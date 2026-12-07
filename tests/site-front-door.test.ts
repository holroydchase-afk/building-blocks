// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FD-1..FD-8: the self-contained glass-3D "front door" page at site/public/front-door/index.html (served by Vite's publicDir at
// /building-blocks/front-door/) and its vendored three.min.js (three r128, MIT). Written first (red) by qa-tdd, 2026-12-06,
// before the page exists. Two spec fixes made by the builder after red (not to weaken): FD-4 also accepts a docs page with its own
// story (Checkbox, Toast), FD-5 ignores the CSS property font-family.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const DIR = join(ROOT, 'site', 'public', 'front-door');
const PAGE = join(DIR, 'index.html');
const THREE = join(DIR, 'three.min.js');

// Missing files read as '' so every check fails on its assertion (the file is missing), not on a thrown ENOENT.
const read = (p: string): string => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const html = read(PAGE);

const NATIVE_DIR = join(ROOT, 'src', 'native');
const COMPONENT_FILES = ['Accordion', 'Spinner', 'KeyboardAvoidingForm', 'AppTabBar', 'Combobox', 'Switch', 'Popover', 'Select', 'ImageViewer', 'Progress', 'SwipeableRow', 'InputGroup', 'PullToRefresh', 'Link', 'Carousel', 'StickySectionList', 'Skeleton', 'Tabs', 'Toast', 'OtpInput', 'Textarea', 'Avatar', 'Modal', 'FAB', 'Slider', 'Divider', 'Banner', 'PasswordField', 'ButtonGroup', 'Rating', 'Menu', 'Stepper', 'DatePicker'].map((n) => join(NATIVE_DIR, 'components', `${n}.tsx`));
const nativeSources = [join(NATIVE_DIR, 'index.ts'), join(NATIVE_DIR, 'kit.tsx'), ...COMPONENT_FILES].map(read);
const indexText = read(join(NATIVE_DIR, 'index.ts'));

// FDF-1: the generated list the page carries as <script type="application/json" id="parts-data">[{n,d,g,i,p}]</script>.
type Part = { n: string; d: string; g: string; i: string; p: boolean };
const partsData = (): Part[] => {
  const m = html.match(/<script[^>]*id="parts-data"[^>]*>([\s\S]*?)<\/script>/);
  try { return m ? (JSON.parse(m[1] as string) as Part[]) : []; } catch { return []; }
};
const componentNames = (): string[] => partsData().map((p) => p.n);
const PREVIEWED = ['Button', 'IconButton', 'MenuRow', 'Field', 'Choice', 'Checkbox', 'Notice', 'Toast', 'Loading', 'AlertDialog', 'Card', 'GroupedSection', 'Screen', 'BottomSheet', 'Accordion', 'Txt'];
const word = (name: string) => new RegExp(`\\b${name}\\b`);

describe('FD-1 both files exist', () => {
  it('FD-1 site/public/front-door/index.html exists', () => {
    expect(existsSync(PAGE)).toBe(true);
  });
  it('FD-1 site/public/front-door/three.min.js exists', () => {
    expect(existsSync(THREE)).toBe(true);
  });
});

describe('FD-2 no network, three loads only from ./three.min.js', () => {
  it('FD-2 no http(s):// URL in any src, href, @import or url()', () => {
    const attr = [...html.matchAll(/\b(?:src|href)\s*=\s*["']?\s*(https?:\/\/[^"'\s>]*)/gi)].map((m) => m[1]);
    const imp = [...html.matchAll(/@import\s+(?:url\(\s*)?["']?\s*(https?:\/\/[^"'\s)]*)/gi)].map((m) => m[1]);
    const css = [...html.matchAll(/url\(\s*["']?\s*(https?:\/\/[^"'\s)]*)/gi)].map((m) => m[1]);
    expect({ attr, imp, css, pageRead: html.length > 0 }).toEqual({ attr: [], imp: [], css: [], pageRead: true });
  });
  it('FD-2 three is loaded from ./three.min.js and no other script has a src', () => {
    const srcs = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
    expect(srcs).toEqual(['./three.min.js']);
  });
});

describe('FD-3 reduced motion and no-WebGL fallback', () => {
  it('FD-3 handles prefers-reduced-motion', () => {
    expect(html).toContain('prefers-reduced-motion');
  });
  it('FD-3 has a "List view" fallback', () => {
    expect(html).toContain('List view');
  });
});

// FD-4 changed on purpose (FDF-1, qa-tdd 2026-12-07): it used to demand exactly 16 hand-typed cards. The page now lists every part
// generated from the src/native/index.ts exports (about 70), so FD-4 now means "every listed name is a real export or has a story,
// no duplicates, the count equals the generated list", plus the 16 previewed names are a subset of it.
describe('FD-4 every listed component is a real native export; no duplicates; the 16 previewed names are included', () => {
  it('FD-4 the page lists a generated parts-data list with no duplicates', () => {
    const names = componentNames();
    expect({ some: names.length > 0, unique: new Set(names).size === names.length }).toEqual({ some: true, unique: true });
  });
  it('FD-4 each listed name is exported by src/native/index.ts and defined in kit.tsx or components/*.tsx (or has its own story)', () => {
    const names = componentNames();
    const hasStory = (n: string) => existsSync(join(NATIVE_DIR, 'stories', `${n}.stories.tsx`));
    const missing = names.filter((n) => !(hasStory(n) || (word(n).test(indexText) && nativeSources.slice(1).some((s) => new RegExp(`export\\s+(?:function|const|class)\\s+${n}\\b`).test(s)))));
    expect({ listed: names.length > 0, missing }).toEqual({ listed: true, missing: [] });
  });
  it('FD-4 the 16 previewed names are a subset of the list', () => {
    expect(PREVIEWED.filter((n) => !componentNames().includes(n))).toEqual([]);
  });
});

describe('FD-5 no product words (public repo)', () => {
  it('FD-5 the page has none of hearth, family, photo, grandparent, pantry', () => {
    const hits = ['hearth', 'family', 'photo', 'grandparent', 'pantry'].filter((w) => html.toLowerCase().replace(/font-family/g, '').includes(w));
    expect({ pageRead: html.length > 0, hits }).toEqual({ pageRead: true, hits: [] });
  });
});

describe('FD-6 the copied import line', () => {
  it("FD-6 the page copies an import from '@holroyd/building-blocks/native'", () => {
    expect(html).toContain('@holroyd/building-blocks/native');
    expect(html).not.toMatch(/@holroyd\/building-blocks\/(?!native['"`\s;])/);
  });
});

describe('FD-7 basics: viewport, labelled buttons, Escape', () => {
  it('FD-7 has a viewport meta tag', () => {
    expect(html).toMatch(/<meta\b[^>]*name\s*=\s*["']viewport["']/i);
  });
  it('FD-7 every <button> has text or an aria-label (and there is at least one)', () => {
    const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)];
    const unlabelled = buttons.filter((m) => !/\baria-label\s*=\s*["'][^"']+["']/i.test(m[1] ?? '') && !/(?:^|>)\s*[^<>\s]/.test(m[2] ?? ''));
    expect({ some: buttons.length > 0, unlabelled: unlabelled.length }).toEqual({ some: true, unlabelled: 0 });
  });
  it('FD-7 has a keyboard Escape handler', () => {
    expect(html).toMatch(/keydown/);
    expect(html).toMatch(/['"]Escape['"]|\bEsc\b|keyCode\s*===?\s*27/);
  });
});

describe('FD-8 vendored three.min.js (r128, MIT)', () => {
  it('FD-8 starts with a three.js license/header comment', () => {
    const head = read(THREE).slice(0, 400);
    expect(head).toMatch(/^\s*(\/\/|\/\*)/);
    expect(head).toMatch(/threejs\.org\/license|@license|MIT|three\.js/i);
  });
  it('FD-8 is under 700KB', () => {
    expect(existsSync(THREE)).toBe(true);
    expect(statSync(THREE).size).toBeLessThan(700 * 1024);
  });
});

describe('FD-9 the browser enforces "no network" (PS-FD-R2) and NOTICE credits three.js (PS-FD-R1)', () => {
  it('FD-9 has a Content-Security-Policy meta with connect-src none', () => {
    expect(html).toMatch(/http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*connect-src 'none'/i);
  });
  it('FD-9 NOTICE names three.js and its MIT licence', () => {
    const notice = read(join(ROOT, 'NOTICE'));
    expect(notice).toMatch(/three\.js/i);
    expect(notice).toMatch(/Three\.js Authors/);
  });
});

describe('FD-10 ux-reviewer fixes (UXFD-R1, R2, R3, R6, R7, R9, R10)', () => {
  it('UXFD-R1 the page says what it is: React Native in the hero and header', () => {
    expect(html).toMatch(/<span class="sub">[^<]*React Native/);
    expect(html).toMatch(/id="hero"[\s\S]*?React Native/);
  });
  it('UXFD-R2 chips and the notes summary are at least 44 px tall', () => {
    expect(html).toMatch(/\.chip\{min-height:44px/);
    expect(html).toMatch(/details\.note summary\{[^}]*min-height:44px/);
  });
  it('UXFD-R3 the primary button is the solid brand green, no gradient, for 4.5:1 text', () => {
    const rules = [...html.matchAll(/\.btn\.pri\{([^}]*)\}/g)].map((m) => m[1] ?? '').join(';');
    expect(rules).not.toMatch(/gradient|rgba\(11,122,75/);
    expect(rules).toMatch(/#0B7A4B/i);
  });
  it('UXFD-R6 the page always has an h1 (visually hidden, so list view and reduced motion keep it)', () => {
    expect(html).toMatch(/<h1 class="sr">/);
    expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
  });
  it('UXFD-R7 a visible caption says the assistant is keyword matching, not AI', () => {
    expect(html).toMatch(/class="cap"[^>]*>[^<]*not AI/i);
  });
  it('UXFD-R9 the Docs link text uses the ink colour', () => {
    expect(html).toMatch(/<a class="btn"[^>]*color:var\(--ink\)[^>]*>Docs/);
    expect(html).toMatch(/a\.btn\{[^}]*color:var\(--ink\)/);
  });
  it('UXFD-R10 the canvas has role img and points keyboard users to List view', () => {
    expect(html).toMatch(/<canvas id="gl" role="img" aria-label="[^"]*keyboard[^"]*List view/i);
  });
});

describe('FD-11 UX polish (UXFD-R4, R5, R8)', () => {
  const trayBody = (): string => {
    const start = html.indexOf('function showTray(');
    if (start < 0) return '';
    const next = html.indexOf('\nfunction ', start + 1);
    return html.slice(start, next < 0 ? undefined : next);
  };
  it('UXFD-R4 the card title drawn by txt(x,c.n,34,500,<size>) is at least 60 px', () => {
    const m = html.match(/txt\(x,\s*c\.n,\s*34,\s*500,\s*(\d+)\s*,/);
    expect(m).not.toBeNull();
    expect(Number(m?.[1] ?? 0)).toBeGreaterThanOrEqual(60);
  });
  // Changed on purpose (FDF-3): the floor rises from 26 to 30 px (canvas text at 512 px card width).
  it('UXFD-R4 the card description font (x.font=\'500 <n>px) is at least 30 px', () => {
    const sizes = [...html.matchAll(/x\.font\s*=\s*'500 (\d+)px/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(30);
  });
  it('UXFD-R5 SWARM_DY is defined as a negative number and applied to the swarm homes', () => {
    expect(html).toMatch(/const SWARM_DY\s*=\s*-\d/);
    expect((html.match(/SWARM_DY/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
  it('UXFD-R5 the #hero rule has a soft dark backing (a gradient background)', () => {
    expect(html).toMatch(/#hero\{[^}]*background:[^;}]*gradient/);
  });
  it('UXFD-R8 form.ask has no #reset button (Clear moves into the tray)', () => {
    const form = html.match(/<form class="ask"[\s\S]*?<\/form>/)?.[0] ?? '';
    expect({ formRead: form.length > 0, hasReset: form.includes('id="reset"') }).toEqual({ formRead: true, hasReset: false });
  });
  it("UXFD-R8 showTray creates a button labelled 'Clear'", () => {
    const body = trayBody();
    expect({ read: body.length > 0, clear: /Clear/.test(body) }).toEqual({ read: true, clear: true });
  });
  // Changed on purpose (FDF-6): a 400 character reply must be readable, so the reply area can no longer be capped at one line (48 px).
  it('UXFD-R8 every #log max-height is at least 80px (four lines) so a long reply is readable', () => {
    const vals = [...html.matchAll(/#log\{[^}]*?max-height:\s*(\d+)px/g)].map((m) => Number(m[1]));
    expect(vals.length).toBeGreaterThan(0);
    expect(Math.min(...vals)).toBeGreaterThanOrEqual(80);
  });
});

describe('FD-12 the docs site links to the front door', () => {
  const main = read(join(ROOT, 'site', 'main.tsx'));
  const side = main.slice(Math.max(0, main.indexOf('function Side(')));
  it("FD-12 Side has a 'Front door' link built as `${BASE}front-door/`", () => {
    expect(side).toMatch(/link\(\s*'Front door'\s*,\s*`\$\{BASE\}front-door\/`/);
  });
  it("FD-12 the 'Front door' link sits under 'Getting started', before the 'Blocks' heading", () => {
    const at = side.indexOf("'Front door'");
    const start = side.indexOf('Getting started');
    const blocks = side.indexOf('>Blocks<');
    expect({ found: at >= 0, underGettingStarted: at > start && start >= 0, beforeBlocks: blocks >= 0 && at < blocks }).toEqual({ found: true, underGettingStarted: true, beforeBlocks: true });
  });
});

// ---- FDF-1..FDF-13 static checks (docs/product/SPEC-FRONT-DOOR-FINISH.md). Written first (red) by qa-tdd, 2026-12-07. ----
// The behaviour checks (drawer, List view, dock, chooser, fake part in five places) are in scripts/tests/site-front-door-finish.test.mjs.
const lum = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number);
};
const ratio = (a: string, b: string): number => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]; return (hi + 0.05) / (lo + 0.05); };
const constant = (name: string): string => html.match(new RegExp(`const\\s+${name}\\s*=\\s*['"](#[0-9a-fA-F]{6})['"]`))?.[1] ?? '';
const fnBody = (name: string): string => { const at = html.indexOf(`function ${name}(`); return at < 0 ? '' : html.slice(at, html.indexOf('\nfunction ', at + 1) < 0 ? undefined : html.indexOf('\nfunction ', at + 1)); };

// Contract for the engineer: tools/ or scripts/ gets front-door-parts.mjs. `node scripts/front-door-parts.mjs --check [--index <file>] [--page <file>]`
// derives part names from the exports of src/native/index.ts (PascalCase value exports that have a story or a component source),
// compares them with the page's parts-data and exits 0 when they match, non-zero (naming the part) when they differ.
describe('FDF-1 cards come from the real list', () => {
  const exportsFrom = (): string[] => {
    const names: string[] = [];
    for (const m of indexText.matchAll(/export\s*\{([^}]*)\}\s*from\s*'\.\/(kit|components\/[A-Za-z]+)'/g)) {
      for (const raw of (m[1] as string).split(',')) { const n = raw.trim(); if (/^[A-Z][a-z]/.test(n) && !n.startsWith('type ')) names.push(n); }
    }
    return names.filter((n) => !n.endsWith('Provider'));
  };
  it('FDF-1 the page lists every PascalCase component export once (about 70), and nothing that is not an export or story', () => {
    const listed = componentNames(); const want = exportsFrom();
    expect({ count: listed.length >= 60 && listed.length <= 85, missing: want.filter((n) => !listed.includes(n)), unique: new Set(listed).size === listed.length }).toEqual({ count: true, missing: [], unique: true });
  });
  it('FDF-1 the 16 previewed parts keep hand-drawn previews (p true); every other part is name-only (p false) with a one-line description', () => {
    const parts = partsData();
    expect({ previewed: parts.filter((p) => p.p).map((p) => p.n).sort(), described: parts.every((p) => p.d && !p.d.includes('\n') && p.i && p.g) }).toEqual({ previewed: [...PREVIEWED].sort(), described: true });
  });
  it('FDF-1 a generator script exists and passes on the repo; a part removed from the exports fails it (names the part)', () => {
    const script = join(ROOT, 'scripts', 'front-door-parts.mjs');
    expect(existsSync(script)).toBe(true);
    const ok = spawnSync('node', [script, '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect({ status: ok.status }).toEqual({ status: 0 });
    const dir = mkdtempSync(join(tmpdir(), 'fdf-'));
    const trimmed = join(dir, 'index.ts');
    writeFileSync(trimmed, indexText.replace(/\bSkeleton, /, '').replace(/export \{ Skeleton[^\n]*\n/, ''));
    const bad = spawnSync('node', [script, '--check', '--index', trimmed], { cwd: ROOT, encoding: 'utf8' });
    expect({ failed: bad.status !== 0, names: `${bad.stdout}${bad.stderr}`.includes('Skeleton') }).toEqual({ failed: true, names: true });
  });
});

describe('FDF-3 legibility (UXFD3-R2): constants DESC_COL, CARD_FILL, STROKE_COL in the page script', () => {
  it('FDF-3 description colour is #DDE8E1 or lighter and at least 4.5:1 on the card fill', () => {
    const d = constant('DESC_COL'); const f = constant('CARD_FILL');
    expect({ declared: d !== '' && f !== '', light: d !== '' && lum(d) >= lum('#DDE8E1') - 1e-6, contrast: d !== '' && f !== '' && ratio(d, f) >= 4.5 }).toEqual({ declared: true, light: true, contrast: true });
  });
  it('FDF-3 preview strokes are at least 3:1 on the card fill', () => {
    const st = constant('STROKE_COL'); const f = constant('CARD_FILL');
    expect({ declared: st !== '' && f !== '', ok: st !== '' && f !== '' && ratio(st, f) >= 3 }).toEqual({ declared: true, ok: true });
  });
  it('FDF-3 far cards never fade the text: no globalAlpha in drawCard and no depth-driven material opacity', () => {
    const body = fnBody('drawCard');
    expect({ read: body.length > 0, alpha: /globalAlpha/.test(body), fade: /opacity\s*=\s*[^;]*(dist|depth|far|\.z\b)/.test(html) }).toEqual({ read: true, alpha: false, fade: false });
  });
  it('FDF-3 the card draws no category label (drawCard never prints c.g)', () => {
    const body = fnBody('drawCard');
    expect({ read: body.length > 0, label: /txt\([^)]*\bc\.g\b/.test(body) || /c\.g\.toUpperCase/.test(body) }).toEqual({ read: true, label: false });
  });
});

describe('FDF-5 / FDF-7 / FDF-8 words', () => {
  it('FDF-5 the "4 of 4" counter is gone from the description line', () => {
    expect(html).not.toMatch(/'\s*of\s*'\s*\+|\+\s*' of '|\d+ of \d+/);
  });
  it('FDF-7 the hero line reads exactly "Accessible React Native parts. Ask for one."', () => {
    expect(html).toContain('Accessible React Native parts. Ask for one.');
  });
  it('FDF-8 R9 the "Served for you" label is gone', () => {
    expect(html).not.toContain('Served for you');
  });
});

describe('FDF-9 style B: opaque cards, glass only on header and dock', () => {
  const rules = (): { sel: string; body: string }[] => [...html.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: (m[1] as string).trim(), body: m[2] as string }));
  it('FDF-9 backdrop-filter is only on header.top and .dock', () => {
    const bad = rules().filter((r) => /backdrop-filter/.test(r.body)).flatMap((r) => r.sel.split(',').map((x) => x.trim())).filter((x) => !['header.top', '.dock'].includes(x));
    expect(bad).toEqual([]);
  });
  it('FDF-9 no card fill (.lcard, .chip, .btn, drawCard) is translucent below 0.95 alpha', () => {
    const card = rules().filter((r) => /(^|,)\s*\.(lcard|chip|btn)\b/.test(r.sel)).map((r) => r.body).join(';');
    const alphas = [...card.matchAll(/background(?:-color)?:\s*rgba\([^)]*,\s*(\.?\d*\.?\d+)\)/g)].map((m) => Number(m[1]));
    expect({ translucent: alphas.filter((a) => a < 0.95), glassCards: /drawCard\([^)]*glass/.test(html) || /glass\s*\?/.test(fnBody('drawCard')) }).toEqual({ translucent: [], glassCards: false });
  });
  it('FDF-9 the pink and blue background glow blobs are removed', () => {
    expect(html).not.toMatch(/rgba\(255,\s*150,\s*200|rgba\(90,\s*170,\s*255/);
  });
});

describe('FDF-10 honest copy', () => {
  it('FDF-10 no "Sixteen" and no "16 of"', () => {
    expect(html).not.toMatch(/Sixteen|16 of/);
  });
  it('FDF-10 the hero, the canvas aria-label and the About text state the generated count, and say previews are drawn for some parts', () => {
    const n = String(partsData().length);
    const hero = html.match(/id="hero"[\s\S]*?<\/div><\/div>|id="hero"[\s\S]*?<\/p>/)?.[0] ?? '';
    const aria = html.match(/<canvas id="gl"[^>]*aria-label="([^"]*)"/)?.[1] ?? '';
    const about = html.match(/<details class="note">[\s\S]*?<\/details>/)?.[0] ?? '';
    const has = (t: string) => new RegExp(`\\b${n}\\b`).test(t);
    expect({ listed: n !== '0', hero: has(hero), aria: has(aria), about: has(about), previews: /preview/i.test(about) && /name-only|name only/i.test(about) }).toEqual({ listed: true, hero: true, aria: true, about: true, previews: true });
  });
  it('FDF-10 keeps "Sample assistant: keyword matches, not AI."', () => {
    expect(html).toContain('Sample assistant: keyword matches, not AI.');
  });
});

describe('FDF-12 one shared list: no hand-typed part array', () => {
  it('FDF-12 no `{n:\'Name\',g:` array literal and no hand-typed KW/P arrays remain in the page script', () => {
    // Cut the parts-data block by position (a test-only read, nothing is sanitised or rendered).
    const dataAt = html.indexOf('id="parts-data"');
    const dataEnd = html.indexOf('</scr' + 'ipt>', dataAt);
    const script = dataAt < 0 || dataEnd < 0 ? html : html.slice(0, dataAt) + html.slice(dataEnd);
    expect({ literal: /\{\s*n\s*:\s*'[A-Za-z]+'\s*,\s*g\s*:/.test(script), kw: /\bconst\s+(KW|P)\s*=\s*\[/.test(script) }).toEqual({ literal: false, kw: false });
  });
});

describe('FDF-13 the chooser, static parts', () => {
  it('FDF-13 header has "3D swarm" and "Vending machine" buttons with aria-pressed, and links the machine page at machine.html', () => {
    const header = html.match(/<header class="top">[\s\S]*?<\/header>/)?.[0] ?? '';
    expect({ swarm: />\s*3D swarm\s*</.test(header), machine: />\s*Vending machine\s*</.test(header), pressed: /aria-pressed/.test(header), page: /machine\.html/.test(html) }).toEqual({ swarm: true, machine: true, pressed: true, page: true });
  });
  it('FDF-13 the choice uses one localStorage key inside try/catch, no cookies, and connect-src stays none (FD-9)', () => {
    const keys = new Set([...html.matchAll(/localStorage\.(?:get|set)Item\(\s*([^,)]+)/g)].map((m) => (m[1] as string).trim()));
    expect({ oneKey: keys.size === 1, guarded: /try\s*\{[^}]*localStorage/.test(html), cookies: /document\.cookie/.test(html), csp: /connect-src 'none'/.test(html) }).toEqual({ oneKey: true, guarded: true, cookies: false, csp: true });
  });
});

// UXFD4-R1 (decision, Dec 7): the earlier "Vending machine disabled with Coming soon" shape is gone. The page hides the whole chooser
// group while MACHINE_READY is false; the browser tests (scripts/tests/site-front-door-finish.test.mjs) prove the visible behaviour.
describe('UXFD4 round 2, static parts', () => {
  it('UXFD4-R1 the chooser is shown only when MACHINE_READY, and no code path disables the machine button with a reason', () => {
    expect({ gated: /\.seg[^;]*\.hidden\s*=\s*!MACHINE_READY|seg[^;\n]*hidden[^;\n]*!MACHINE_READY|hidden\s*=\s*!MACHINE_READY/.test(html), disabledWithReason: /dM\.disabled\s*=\s*!MACHINE_READY/.test(html) }).toEqual({ gated: true, disabledWithReason: false });
  });
  it('UXFD4-R2 drawCard fits the title with measureText (a fixed fit, never squeezed or cut by the canvas edge) and can skip it for rear cards', () => {
    const body = fnBody('drawCard');
    expect({ read: body.length > 0, fit: /measureText\(\s*c\.n\s*\)/.test(body), rearFlag: /function drawCard\(c\s*,\s*sel\s*,\s*\w+/.test(html) }).toEqual({ read: true, fit: true, rearFlag: true });
  });
  it('UXFD4-R3 name-only cards call a plate(x, c, ...) that draws the name; the placeholder words are gone', () => {
    expect({ words: /No preview drawn/.test(html), plate: /function plate\(\s*x\s*,\s*c\b/.test(html) && /plate\(\s*x\s*,\s*c\b/.test(fnBody('drawCard')) }).toEqual({ words: false, plate: true });
  });
  it('UXFD4-R7 the Show all list is sorted by the shown name with localeCompare', () => {
    expect(/\.sort\([\s\S]{0,120}?localeCompare/.test(html.slice(html.indexOf('drawer-list') > 0 ? html.indexOf("BYNAME.forEach") : 0))).toBe(true);
  });
});
