// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// DC-1..DC-8: the on-device Storybook (issue 17), a second catalog beside the web one. Written first (red), 2026-11-28.
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const exists = (...p: string[]) => fs.existsSync(path.join(ROOT, ...p));
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const storyFiles = () => walk(path.join(ROOT, 'src')).filter((f) => /\.stories\.tsx?$/.test(f));

describe('DC on-device catalog', () => {
  it('DC-1 the web catalog stays the main one (framework and build-storybook unchanged)', () => {
    expect(read('.storybook', 'main.ts')).toContain('@storybook/react-native-web-vite');
    expect(read('package.json')).toContain('"build-storybook": "storybook build"');
  });

  it('DC-2 the device catalog has its config, its app entry and an Expo app config', () => {
    for (const f of [['.rnstorybook', 'main.ts'], ['.rnstorybook', 'preview.tsx'], ['.rnstorybook', 'index.tsx'], ['index.js'], ['metro.config.js'], ['app.json']]) {
      expect({ f: f.join('/'), has: exists(...f) }).toEqual({ f: f.join('/'), has: true });
    }
  });

  it('DC-3 it reuses src stories with the same glob as the web catalog (one set of stories)', () => {
    const glob = /stories:\s*\[\s*['"](.+?)['"]/;
    const web = glob.exec(read('.storybook', 'main.ts'))?.[1]?.replaceAll('../', '');
    const device = glob.exec(read('.rnstorybook', 'main.ts'))?.[1]?.replaceAll('../', '');
    expect(web).toBeDefined();
    expect(device).toBe(web);
  });

  it('DC-4 the generated story list scans src and its pattern matches every story file', () => {
    const generated = read('.rnstorybook', 'storybook.requires.ts');
    expect(generated).toContain('directory: "./src"');
    const files = storyFiles();
    expect(files.length).toBeGreaterThan(10);
    const pattern = /\.stories\.(ts|tsx)$/;
    expect(generated).toContain('.stories\\.(ts|tsx)');
    expect(files.filter((f) => !pattern.test(f))).toEqual([]);
  });

  it('DC-5 the device preview applies the same toolbar globals (theme, mode, easy, contrast, os) and uses no web-only API', () => {
    const preview = read('.rnstorybook', 'preview.tsx');
    for (const g of ['theme', 'mode', 'easy', 'contrast']) expect(preview).toContain(`globals.${g}`);
    expect(preview).toMatch(/os=.*Platform\.OS|Platform\.OS/);
    expect(preview).not.toMatch(/\bdocument\.|\bwindow\./);
  });

  it('DC-6 no network or telemetry in the device catalog files', () => {
    for (const f of ['main.ts', 'preview.tsx', 'index.tsx']) {
      expect(read('.rnstorybook', f)).not.toMatch(/fetch\(|XMLHttpRequest|https?:\/\/|analytics|sentry/i);
    }
    expect(read('metro.config.js')).not.toMatch(/https?:\/\//);
  });

  it('DC-7 scripts and docs: storybook:device runs it, README and a docs page explain it, and the package stays private', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string>; private: boolean };
    expect(pkg.scripts['storybook:device']).toBeDefined();
    expect(pkg.private).toBe(true);
    expect(exists('docs', 'ON-DEVICE-STORYBOOK.md')).toBe(true);
    expect(read('README.md')).toContain('ON-DEVICE-STORYBOOK.md');
  });

  it('DC-8 CI bundles the device catalog for iOS on every pull request', () => {
    expect(read('.github', 'workflows', 'ci.yml')).toMatch(/expo export --platform ios/);
  });
});
