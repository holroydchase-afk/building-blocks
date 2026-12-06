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
    const unlabelled = buttons.filter((m) => !/\baria-label\s*=\s*["'][^"']+["']/i.test(m[1] ?? '') && (m[2] ?? '').replace(/<[^>]*>/g, '').trim() === '');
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
