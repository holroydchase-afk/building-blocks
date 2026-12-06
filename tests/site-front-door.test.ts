// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FD-1..FD-8: the self-contained glass-3D "front door" page at site/public/front-door/index.html (served by Vite's publicDir at
// /building-blocks/front-door/) and its vendored three.min.js (three r128, MIT). Written first (red) by qa-tdd, 2026-12-06,
// before the page exists. Two spec fixes made by the builder after red (not to weaken): FD-4 also accepts a docs page with its own
// story (Checkbox, Toast), FD-5 ignores the CSS property font-family.
import { existsSync, readFileSync, statSync } from 'node:fs';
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

const componentNames = (): string[] => [...html.matchAll(/\{\s*n\s*:\s*'([^']+)'/g)].map((m) => m[1] as string);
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

describe('FD-4 every listed component is a real native export, exactly 16 listed', () => {
  it('FD-4 the page lists exactly 16 components (unique)', () => {
    const names = componentNames();
    expect({ count: names.length, unique: new Set(names).size }).toEqual({ count: 16, unique: 16 });
  });
  it('FD-4 each listed name is exported by src/native/index.ts and defined in kit.tsx or components/*.tsx', () => {
    const names = componentNames();
    // A name counts if it is a native export, or it is a docs page with its own story (Checkbox is Choice kind="checkbox"; Toast is ToastProvider).
    const hasStory = (n: string) => existsSync(join(NATIVE_DIR, 'stories', `${n}.stories.tsx`));
    const missing = names.filter((n) => !(hasStory(n) || (word(n).test(indexText) && nativeSources.slice(1).some((s) => new RegExp(`export\\s+(?:function|const|class)\\s+${n}\\b`).test(s)))));
    expect({ listed: names.length > 0, missing }).toEqual({ listed: true, missing: [] });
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
  it('UXFD-R4 the card description font (x.font=\'500 <n>px) is at least 26 px', () => {
    const sizes = [...html.matchAll(/x\.font\s*=\s*'500 (\d+)px/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(26);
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
  it('UXFD-R8 every #log max-height is at most 48px', () => {
    const vals = [...html.matchAll(/#log\{[^}]*?max-height:\s*(\d+)px/g)].map((m) => Number(m[1]));
    expect(vals.length).toBeGreaterThan(0);
    expect(Math.max(...vals)).toBeLessThanOrEqual(48);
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
