// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-80, CL-81, CL-82, CL-83, CL-94, CL-97, CL-98, CL-99, CL-100 (docs/product/SPEC-MEDIA-LAYER.md), PR 1 (core + testing fixtures).
// Contract for the layer: src/media/index.ts is the one entry of the pure core, src/media/testing/index.ts the one entry of
// the fixtures. PR 2 adds the Expo adapters (./media/expo; CL-80, CL-81, CL-82, CL-95, CL-96): their behaviour is tested in
// src/media/expo/__tests__, their package shape and import rules here.
// Written first (red) by qa-tdd, 2026-11-28.
import fs from 'node:fs';
import path from 'node:path';
import * as media from '../src/media';

const ROOT = path.join(__dirname, '..');
const M = path.join(ROOT, 'src', 'media');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const exists = (...p: string[]) => fs.existsSync(path.join(ROOT, ...p));
const walk = (dir: string, skip: (name: string) => boolean = () => false): string[] =>
  !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (skip(d.name)) return [];
    return d.isDirectory() ? walk(p, skip) : [p];
  });
/** Library sources of the core: not the tests, not the fixtures, not the (later) Expo adapters. */
const core = (): string[] => walk(M, (n) => n === '__tests__' || n === 'testing' || n === 'expo').filter((f) => /\.(ts|tsx)$/.test(f));
const fixtures = (): string[] => walk(path.join(M, 'testing'), (n) => n === '__tests__').filter((f) => /\.(ts|tsx)$/.test(f));
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const importsOf = (f: string): string[] => [...noComments(fs.readFileSync(f, 'utf8')).matchAll(/(?:from|import|require)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!);
const rel = (f: string) => path.relative(ROOT, f);

const CORE_FILES = ['policy', 'errors', 'clean', 'cleanVideo', 'pixels', 'pipeline', 'prepare', 'preview', 'captureDate'];
const PUBLIC = [
  'MEDIA_POLICY', 'MediaError', 'cleanImage', 'verifyClean', 'cleanVideo', 'verifyVideoClean', 'videoMimeType',
  'processImage', 'processPoster', 'processVideo', 'checkVideo', 'buildMediaSpec', 'fitLongEdge', 'hasExif',
  'DISPLAY_LONG_EDGE', 'DISPLAY_QUALITY', 'MAX_VIDEO_BYTES', 'THUMB_LONG_EDGE', 'THUMB_TARGET_BYTES', 'THUMB_MAX_BYTES', 'VIDEO_MAX_MS',
  'prepareItem', 'makePreviewBytes', 'PREVIEW_LONG_EDGE',
  'captureInfo', 'takenAtFromAsset', 'phoneTimeZone', 'FUTURE_SLACK_MS',
  'dHash64', 'hamming', 'sharpness', 'meanLuma', 'isDark', 'nearDuplicateGroups', 'NEAR_DUPLICATE_BITS', 'grayFromJpeg',
];
/** Names from the seed that must not come across (product API types, product words, bundled bytes). */
const GONE = ['ApiError', 'processPhoto', 'ProcessedPhoto', 'buildUploadSpec', 'encryptedSize', 'UploadItemSpec', 'QueueItem', 'placeholderPoster', 'VIDEO_POSTER_B64', 'BULK_PICK_LIMIT', 'planBatch'];

describe('CL-80 one public entry per layer', () => {
  const pkg = () => JSON.parse(read('package.json')) as { exports: Record<string, { types?: string; default?: string } | string> };

  it.each([['./media', 'src/media/index.ts'], ['./media/expo', 'src/media/expo/index.ts'], ['./media/testing', 'src/media/testing/index.ts']])('CL-80 package.json exports "%s" with types, pointing at %s', (key, file) => {
    const e = pkg().exports[key] as { types?: string; default?: string } | undefined;
    expect(e).toBeTruthy();
    expect(e?.types).toBe(`./${file}`);
    expect(e?.default).toBe(`./${file}`);
    expect(exists(...file.split('/'))).toBe(true);
  });

  it('CL-80 the earlier layers are still exported', () => {
    for (const k of ['./native', './platform', './app-kit', './messenger', './package.json']) expect({ k, has: Boolean(pkg().exports[k]) }).toEqual({ k, has: true });
  });

  it('CL-80 ./media/expo is one entry file: src/media/expo/index.ts re-exports the adapters, and ./media does not re-export it', () => {
    expect(exists('src', 'media', 'expo', 'index.ts')).toBe(true);
    const idx = read('src', 'media', 'expo', 'index.ts');
    for (const m of ['expoManipulator', 'expoPoster', 'pick']) expect({ m, has: new RegExp(`from ['"]\\./${m}['"]`).test(idx) }).toEqual({ m, has: true });
    expect(/['"][^'"]*\bexpo\b[^'"]*['"]|\bexpo[A-Z]/.test(noComments(read('src', 'media', 'index.ts')))).toBe(false); // the word `export` contains `expo`: match module paths and adapter names only
  });

  it('CL-80 src/media/index.ts exports every public name', () => {
    const api = media as unknown as Record<string, unknown>;
    expect(PUBLIC.filter((n) => api[n] === undefined)).toEqual([]);
  });

  it('CL-80 nothing from the seed that is product API, a product word or bundled bytes comes across', () => {
    const api = media as unknown as Record<string, unknown>;
    expect(GONE.filter((n) => api[n] !== undefined)).toEqual([]);
  });

  it.each(CORE_FILES)('CL-80 module %s exists as src/media/%s.ts', (m) => {
    expect(exists('src', 'media', `${m}.ts`)).toBe(true);
  });

  it('CL-80 nothing outside the layer deep-imports a media file by path', () => {
    const files = walk(path.join(ROOT, 'src')).filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith(M));
    const hits = files.filter((f) => /from ['"][^'"]*media\/(?!index|testing)[^'"]+['"]/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map(rel)).toEqual([]);
  });

  it('CL-80 the core is pure TypeScript: no .tsx, no .js, no native or web twin files', () => {
    const files = walk(M, (n) => n === '__tests__' || n === 'testing' || n === 'expo');
    expect(files.length).toBeGreaterThan(8);
    expect(files.filter((f) => !/\.ts$/.test(f) || /\.(web|native|ios|android)\.ts$/.test(f)).map(rel)).toEqual([]);
  });
});

describe('CL-81 jpeg-js', () => {
  const pkg = () => JSON.parse(read('package.json')) as { dependencies?: Record<string, string>; peerDependencies?: Record<string, string> };

  it('CL-81 jpeg-js is a pinned runtime dependency (exactly 0.4.4)', () => {
    expect(pkg().dependencies?.['jpeg-js']).toBe('0.4.4');
  });

  it('CL-81 only pixels.ts imports it, and the other core files import nothing but each other', () => {
    expect(core().length).toBeGreaterThan(8);
    const users = [...core(), ...fixtures()].filter((f) => importsOf(f).includes('jpeg-js')).map((f) => path.basename(f));
    expect(users).toEqual(['pixels.ts']);
  });

  it('CL-102 jpeg-js is BSD-3-Clause, not MIT: NOTICE says so, with its author, so users of the library keep the notice (QA-R1)', () => {
    const n = read('NOTICE');
    expect(n).toMatch(/jpeg-js/);
    expect(n).toMatch(/BSD-3-Clause/);
    expect(n).toMatch(/Eugene Ware/);
  });

  it('CL-81 the installed jpeg-js has no install scripts', () => {
    const j = JSON.parse(read('node_modules', 'jpeg-js', 'package.json')) as { version: string; scripts?: Record<string, string> };
    expect(j.version).toBe('0.4.4');
    expect(Object.keys(j.scripts ?? {}).filter((s) => /^(pre|post)?install$|^prepare$/.test(s))).toEqual([]);
  });

  const EXPO4 = ['expo-image-manipulator', 'expo-image-picker', 'expo-media-library', 'expo-video'];
  const full = () => JSON.parse(read('package.json')) as { peerDependencies?: Record<string, string>; peerDependenciesMeta?: Record<string, { optional?: boolean }>; devDependencies?: Record<string, string>; dependencies?: Record<string, string> };

  it.each(EXPO4)('CL-81 %s is a peer at ~58.0.0, marked optional in peerDependenciesMeta, and a devDependency for the tests', (name) => {
    expect(full().peerDependencies?.[name]).toBe('~58.0.0');
    expect(full().peerDependenciesMeta?.[name]).toEqual({ optional: true });
    expect(full().devDependencies?.[name]).toMatch(/^[~^]?58\.0\.\d+$/);
  });

  it('CL-81 the four are not runtime dependencies, and the peers that were already optional stay optional', () => {
    for (const n of EXPO4) expect({ n, dep: full().dependencies?.[n] }).toEqual({ n, dep: undefined });
    expect(full().peerDependenciesMeta?.['expo-constants']).toEqual({ optional: true });
    expect(full().peerDependenciesMeta?.['expo-notifications']).toEqual({ optional: true });
  });

  it('CL-81 every peerDependenciesMeta key is a declared peer (no stray entry)', () => {
    for (const k of Object.keys(full().peerDependenciesMeta ?? {})) expect({ k, peer: Boolean(full().peerDependencies?.[k]) }).toEqual({ k, peer: true });
  });
});

describe('CL-82 the core never needs an Expo package', () => {
  it('CL-82 no file under src/media outside src/media/expo imports an expo-* package, react, or react-native', () => {
    const files = [...core(), ...fixtures()];
    expect(files.length).toBeGreaterThan(8);
    const hits = files.flatMap((f) => importsOf(f).filter((i) => /^(expo($|[-/])|react($|\/)|react-native)/.test(i)).map((i) => `${rel(f)} -> ${i}`));
    expect(hits).toEqual([]);
  });

  it('CL-82 no file under src/media outside src/media/expo (tests included) imports an expo-* package, and none imports src/media/expo', () => {
    const files = walk(M, (n) => n === 'expo').filter((f) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThan(15);
    const hits = files.flatMap((f) => importsOf(f).filter((i) => /^expo($|[-/])/.test(i) || /(^|\/)expo(\/|$)/.test(i)).map((i) => `${rel(f)} -> ${i}`));
    expect(hits).toEqual([]);
  });

  it('CL-82 the adapters import the library\'s legacy media-library entry (never the bare package) and only the four packages', () => {
    const files = walk(path.join(M, 'expo'), (n) => n === '__tests__').filter((f) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(4);
    const ext = files.flatMap((f) => importsOf(f).filter((i) => !i.startsWith('.')).map((i) => ({ f: rel(f), i })));
    const allowed = ['expo-image-manipulator', 'expo-image-picker', 'expo-media-library/legacy', 'expo-video', 'react-native'];
    expect(ext.filter((e) => !allowed.includes(e.i))).toEqual([]);
    expect(ext.some((e) => e.i === 'expo-media-library')).toBe(false);
    expect(ext.some((e) => e.i === 'expo-media-library/legacy')).toBe(true);
  });

  it('CL-82 the adapters reach into the core only through its files, never the other way round (the core never names ./expo)', () => {
    for (const f of core()) for (const i of importsOf(f)) expect({ f: rel(f), i }).toEqual({ f: rel(f), i: i.replace(/expo/g, '') });
  });

  it('CL-82 the only import that leaves the layer is the type-only upload store types', () => {
    const outside = core().flatMap((f) => importsOf(f).filter((i) => i.startsWith('.') && !path.resolve(path.dirname(f), i).startsWith(M)).map((i) => ({ f: rel(f), i })));
    expect(outside.length).toBeGreaterThan(0); // prepare.ts reuses QueuedItem and Prepared
    for (const o of outside) expect(o.i).toBe('../platform/uploadStoreTypes');
    for (const f of core()) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/^import\s+(?!type\b)[^\n]*uploadStoreTypes['"]/gm)) expect({ f: rel(f), line: m[0] }).toEqual({ f: rel(f), line: 'import type ...' });
    }
  });

  it('CL-82 importing ./media with the four Expo packages (and the rest of expo) not resolvable succeeds', () => {
    const names = ['expo-image-manipulator', 'expo-image-picker', 'expo-media-library', 'expo-media-library/legacy', 'expo-video', 'expo-crypto', 'expo-file-system', 'expo-file-system/legacy', 'expo-haptics', 'expo-secure-store'];
    let api: Record<string, unknown> | undefined;
    jest.isolateModules(() => {
      for (const n of names) jest.doMock(n, () => { throw new Error(`Cannot find module '${n}'`); }, { virtual: true });
      api = require('../src/media') as Record<string, unknown>;
    });
    expect(api).toBeDefined();
    expect(typeof api!.cleanImage).toBe('function');
    expect(typeof api!.prepareItem).toBe('function');
  });

  it('CL-82 importing ./media never loads src/media/expo (a copy of it that throws on load is never touched)', () => {
    let api: Record<string, unknown> | undefined;
    jest.isolateModules(() => {
      jest.doMock('../src/media/expo/index', () => { throw new Error('the Expo adapters were loaded by ./media'); }, { virtual: true });
      jest.doMock('../src/media/expo/pick', () => { throw new Error('the Expo adapters were loaded by ./media'); }, { virtual: true });
      api = require('../src/media') as Record<string, unknown>;
    });
    expect(typeof api!.cleanImage).toBe('function');
  });
});

describe('CL-83 nothing logs or reports', () => {
  it('CL-83 no core file calls console.*, a logger, a reporter or an error service', () => {
    expect(core().length).toBeGreaterThan(8);
    const hits = core().filter((f) => /\bconsole\s*\.|\blogger\b|\bLogger\b|reporter|\breport\s*\(|Sentry|captureException|reportError|trackEvent|breadcrumb/.test(noComments(fs.readFileSync(f, 'utf8')))).map(rel);
    expect(hits).toEqual([]);
  });

  it('CL-83 no fixture logs either', () => {
    expect(fixtures().filter((f) => /\bconsole\s*\./.test(noComments(fs.readFileSync(f, 'utf8')))).map(rel)).toEqual([]);
  });

  it('CL-83 every MediaError is built from a code alone: no second argument, so no message can carry a value', () => {
    const hits = core().flatMap((f) => noComments(fs.readFileSync(f, 'utf8')).split('\n').flatMap((l, i) => (/new MediaError\([^()]*,/.test(l) ? [`${rel(f)}:${i + 1}: ${l.trim()}`] : [])));
    expect(hits).toEqual([]);
  });
});

describe('CL-97 no product words, headers', () => {
  const BAD = /hearth|grandparent|postcard|\bfamily\b|\bcircles?\b|\bphotos?\b/i;
  const scanned = () => [
    ...walk(M).filter((f) => /\.(ts|tsx|md|json)$/.test(f)),
    ...walk(path.join(ROOT, 'docs', 'media')).filter((f) => /\.md$/.test(f)),
    path.join(ROOT, 'docs', 'product', 'SPEC-MEDIA-LAYER.md'),
  ];

  it('CL-97 src/media (tests and fixtures too), docs/media and the spec contain none of the product words, nor the word for a picture (photo)', () => {
    expect(scanned().length).toBeGreaterThan(20);
    const hits = scanned().flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (BAD.test(l) ? [`${rel(f)}:${i + 1}`] : [])));
    expect(hits).toEqual([]);
  });

  it('CL-97 no real names or places in the fixtures or the tests', () => {
    const NAMES = /\b(Mia|Leo|Lakeview|Charlotte|Pawpaw|Gammy)\b/;
    const hits = walk(M).filter((f) => /\.(ts|tsx)$/.test(f)).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (NAMES.test(l) ? [`${rel(f)}:${i + 1}`] : [])));
    expect(hits).toEqual([]);
  });

  it('CL-97 every file under src/media starts with the MIT SPDX line then the copyright', () => {
    const files = walk(M).filter((f) => /\.(ts|tsx|js)$/.test(f));
    expect(files.length).toBeGreaterThan(20);
    const bad = files.filter((f) => {
      const [a, b] = fs.readFileSync(f, 'utf8').split('\n');
      return a !== '// SPDX-License-Identifier: MIT' || b !== '// Copyright (C) 2026 Chase Holroyd';
    });
    expect(bad.map(rel)).toEqual([]);
  });

  it('CL-97 no AGPL text is left in src/media or docs/media', () => {
    const hits = [...walk(M), ...walk(path.join(ROOT, 'docs', 'media'))].filter((f) => /\.(ts|tsx|md)$/.test(f) && /AGPL/i.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map(rel)).toEqual([]);
  });

  it('CL-97 every core module states its contract in a header comment after the licence lines', () => {
    const missing = CORE_FILES.filter((m) => !exists('src', 'media', `${m}.ts`) || !/^\/\/ SPDX.*\n\/\/ Copyright.*\n\/\/ \S/.test(read('src', 'media', `${m}.ts`)));
    expect(missing).toEqual([]);
  });
});

describe('CL-98 no network, no telemetry', () => {
  const XMP_NAMESPACE = /http:\/\/ns\.adobe\.com\/(xap|xmp)\/[0-9./]*(extension\/)?/g; // the data the cleaner looks for, not an address it opens
  it('CL-98 no core file calls fetch, opens a socket, names an analytics service or holds a web address', () => {
    expect(core().length).toBeGreaterThan(8);
    const hits = core().filter((f) => /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|analytics|telemetry|https?:\/\//i.test(noComments(fs.readFileSync(f, 'utf8')).replace(XMP_NAMESPACE, '')));
    expect(hits.map(rel)).toEqual([]);
  });

  it('CL-98 no core file reads or writes a file or storage itself: the only input is the readBytes the caller passes', () => {
    const hits = core().filter((f) => /\bfs\b|readFile|writeFile|localStorage|sessionStorage|AsyncStorage|indexedDB|FileSystem/.test(noComments(fs.readFileSync(f, 'utf8'))));
    expect(hits.map(rel)).toEqual([]);
  });
});

describe('CL-99 docs per module', () => {
  const DOCS = [...CORE_FILES, 'testing', 'policy-change'];
  for (const name of DOCS) {
    it(`CL-99 docs/media/${name}.md says what it is for, shows usage, has do and don't, and is finished (no TODO)`, () => {
      expect(exists('docs', 'media', `${name}.md`)).toBe(true);
      const md = exists('docs', 'media', `${name}.md`) ? read('docs', 'media', `${name}.md`) : '';
      for (const h of [/what it('s| is) for/i, /usage/i, /do\b.*don'?t|don'?t/i]) expect({ name, h: String(h), has: h.test(md) }).toEqual({ name, h: String(h), has: true });
      expect(md).toMatch(/```(ts|tsx)/);
      expect(md).not.toMatch(/TODO|TBD|FIXME/);
      expect(md.length).toBeGreaterThan(400);
    });
  }

  it.each(['policy', 'clean', 'cleanVideo'])('CL-99 docs/media/%s.md has a privacy note that says it fails closed and what stays on the phone', (name) => {
    const md = exists('docs', 'media', `${name}.md`) ? read('docs', 'media', `${name}.md`) : '';
    expect(md).toMatch(/privacy/i);
    expect(md).toMatch(/fail(s|ing)? closed/i);
  });

  it.each([
    ['clean', /verifyClean/], ['cleanVideo', /verifyVideoClean/], ['pipeline', /processImage/], ['prepare', /sizeOf/],
    ['pixels', /grayFromJpeg/], ['captureDate', /takenAtFromAsset|captureInfo/], ['testing', /SECRETS/], ['errors', /UNREADABLE/],
    ['preview', /makePreviewBytes/], ['policy', /MEDIA_POLICY/],
  ])('CL-99 docs/media/%s.md names the thing it documents', (name, re) => {
    expect(exists('docs', 'media', `${name}.md`) ? read('docs', 'media', `${name}.md`) : '').toMatch(re);
  });

  it('CL-99 docs/media/prepare.md says the placeholder poster is required and ships no bytes', () => {
    const md = exists('docs', 'media', 'prepare.md') ? read('docs', 'media', 'prepare.md') : '';
    expect(md).toMatch(/placeholderPoster/);
    expect(md).toMatch(/required|must (be )?(pass|provid|suppl)/i);
  });

  it('CL-99 docs/media/policy-change.md says how a rule changes: a review, a version bump and tests', () => {
    const md = exists('docs', 'media', 'policy-change.md') ? read('docs', 'media', 'policy-change.md') : '';
    expect(md).toMatch(/privacy review/i);
    expect(md).toMatch(/version/i);
    expect(md).toMatch(/test/i);
    expect(md).toMatch(/Chase|owner|maintainer/i);
  });

  it('CL-99 docs/media/errors.md lists every code and says no message carries a uri, caption, name or bytes', () => {
    const md = exists('docs', 'media', 'errors.md') ? read('docs', 'media', 'errors.md') : '';
    for (const c of ['UNREADABLE', 'META_LOCATION', 'META_DATETIME', 'META_CAMERA', 'META_ORIENTATION', 'META_SOFTWARE', 'META_MAKERNOTE', 'META_XMP', 'META_FACES', 'META_OTHER', 'UNSUPPORTED_POLICY', 'VIDEO_TOO_LONG']) expect({ c, has: md.includes(c) }).toEqual({ c, has: true });
    expect(md).toMatch(/uri/i);
    expect(md).toMatch(/caption/i);
  });
});

describe('CL-100 NOTICE and HANDOFF', () => {
  it('CL-100 NOTICE records the media seed and its date', () => {
    const n = read('NOTICE');
    expect(n).toMatch(/src\/media/);
    expect(n).toMatch(/2026-11-2\d/);
    expect(n).toMatch(/media[^.\n]*(seed|moved)|(seed|moved)[^.\n]*media/i);
  });

  it('CL-100 HANDOFF.md says the /media layer was seeded from the app\'s media code', () => {
    const h = read('HANDOFF.md');
    expect(h).toMatch(/\/media/);
    expect(h).toMatch(/seeded from[^.\n]*media|media[^.\n]*seeded from/i);
  });
});

describe('CL-95 and CL-96 the adapters\' source rules (behaviour: src/media/expo/__tests__)', () => {
  const adapterFiles = () => walk(path.join(M, 'expo'), (n) => n === '__tests__').filter((f) => /\.(ts|tsx)$/.test(f));
  const src = (name: string) => (exists('src', 'media', 'expo', `${name}.ts`) ? noComments(read('src', 'media', 'expo', `${name}.ts`)) : '');

  it('CL-95 the three adapters and their entry exist as src/media/expo/{expoManipulator,expoPoster,pick,index}.ts', () => {
    for (const n of ['expoManipulator', 'expoPoster', 'pick', 'index']) expect({ n, has: exists('src', 'media', 'expo', `${n}.ts`) }).toEqual({ n, has: true });
  });

  it('CL-95 the pickers take their limit from the caller: no 10, 100 or default constant baked into the source', () => {
    const p = src('pick');
    expect(p).toMatch(/\blimit\b/);
    expect(p).toMatch(/imagesOnly/);
    expect(p).toMatch(/videos/);
    expect(p).not.toMatch(/selectionLimit:\s*\d/);
    expect(p).not.toMatch(/BULK_PICK_LIMIT|=\s*(10|100)\s*[,)]/);
  });

  it('CL-95 the pickers never prompt for library access themselves: requestPermissionsAsync of the media library is never called', () => {
    expect(src('pick')).not.toMatch(/MediaLibrary\.requestPermissionsAsync|requestPermissionsAsync\s*\(/);
  });

  it('CL-95 EXIF is requested only by pickMany: the source names exif: false for pickSome and exif: true for pickMany', () => {
    const p = src('pick');
    expect(p).toMatch(/exif:\s*false/);
    expect(p).toMatch(/exif:\s*true/);
  });

  it('CL-96 no adapter calls console.*, a logger or a reporter, so a uri cannot be logged', () => {
    expect(adapterFiles().length).toBeGreaterThanOrEqual(4);
    const hits = adapterFiles().filter((f) => /\bconsole\s*\.|\blogger\b|reporter|Sentry|captureException|reportError/.test(noComments(fs.readFileSync(f, 'utf8')))).map(rel);
    expect(hits).toEqual([]);
  });

  it('CL-98 no adapter calls fetch or holds a web address; the only I/O is the Expo packages', () => {
    const hits = adapterFiles().filter((f) => /\bfetch\s*\(|XMLHttpRequest|WebSocket|analytics|telemetry|https?:\/\//i.test(noComments(fs.readFileSync(f, 'utf8')))).map(rel);
    expect(hits).toEqual([]);
  });

  it('CL-96 makePoster releases in finally blocks (the player, the frame and the image ref), and the manipulator releases the ref it renders', () => {
    const poster = src('expoPoster');
    expect((poster.match(/\.release\(\)/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect((poster.match(/\bfinally\b/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(src('expoManipulator')).toMatch(/\.release\(\)/);
  });

  it('CL-96 makePoster says what happens on the web in code: it returns null (a Platform check or a caught player failure)', () => {
    expect(src('expoPoster')).toMatch(/Platform|catch/);
    expect(src('expoPoster')).toMatch(/return null/);
  });
});
