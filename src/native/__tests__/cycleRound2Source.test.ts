// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Cycle building-blocks v1, review round 2: the source-text checks. Written first, red, by qa-tdd, 2026-12-01.
//   ARC-R1 no component hard-codes a target size (the 44 literal or MIN_TARGET 48 or an Easy view number);
//   UX-R3 docs say the 44 pt baseline; CAP-R1 every dev unit has a story the capture tool can resolve.
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');
/** Source without comments, keeping line numbers. */
const code = (src: string): string[] => src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split('\n').map((l) => l.replace(/(^|[^:'"`])\/\/.*$/, '$1'));
const files = (dir: string): string[] => fs.readdirSync(path.join(ROOT, dir)).filter((f) => /\.tsx?$/.test(f) && !/\.(test|stories)\./.test(f)).map((f) => `${dir}/${f}`);

const COMPONENT_FILES = ['src/native/kit.tsx', ...files('src/native/components'), ...files('src/native/components/_internal'), ...files('src/chat')];

describe('ARC-R1 no component source hard-codes a target size', () => {
  it.each(COMPONENT_FILES)('ARC-R1 %s reads theme.minTarget: no MIN_TARGET, no 44 literal, no Easy view target number', (file) => {
    const bad: string[] = [];
    code(read(file)).forEach((line, i) => {
      const at = `${file}:${i + 1}: ${line.trim().slice(0, 90)}`;
      if (/\bMIN_TARGET\b/.test(line)) bad.push(`${at} (MIN_TARGET is the 48 floor)`);
      // DateStamp's stamp is a decorative mark, not a control: its 44 is a shape.
      if (/\b44\b/.test(line) && !/^\s*stamp:/.test(line)) bad.push(`${at} (the 44 literal; use theme.minTarget or BASE_TARGET)`);
      if (/minHeight|minWidth/.test(line) && /easyView\s*\?\s*\d+/.test(line)) bad.push(`${at} (an Easy view number in a component; the preset supplies it)`);
    });
    expect(bad).toEqual([]);
  });
});

describe('UX-R3 docs for the older kit components promise the 44 pt baseline, not 48', () => {
  it.each(['Button', 'BackButton', 'BottomSheet', 'ErrorState', 'ImageTile', 'ListRow', 'Notice', 'SearchField'])('UX-R3 docs/components/%s.md', (name) => {
    const lines = read(`docs/components/${name}.md`).split('\n');
    const bad48 = lines.filter((l) => /\b48\b/.test(l) && !/easy view/i.test(l)).map((l) => l.trim().slice(0, 100));
    expect({ says44: lines.some((l) => /\b44\b/.test(l)), mentionsBase48WithoutEasyView: bad48 }).toEqual({ says44: true, mentionsBase48WithoutEasyView: [] });
  });
});

describe('CAP-R1 the capture tool resolves a story for every kit unit the cycle lists', () => {
  const titles = new Map<string, string[]>(); // last title segment -> exported story names
  for (const f of fs.readdirSync(path.join(ROOT, 'src/native/stories')).filter((x) => x.endsWith('.stories.tsx'))) {
    const src = read(`src/native/stories/${f}`);
    const t = /title:\s*'([^']+)'/.exec(src)?.[1];
    if (!t) continue;
    const names = [...src.matchAll(/^export const (\w+)\s*=/gm)].map((m) => m[1]!);
    titles.set(t.split('/').pop()!, [...(titles.get(t.split('/').pop()!) ?? []), ...names]);
  }
  it.each(['AddCard', 'AddTile', 'AvatarTile', 'DateStamp', 'MenuLine'])('CAP-R1 %s has a Light story under a title ending in its name', (unit) => {
    expect({ unit, light: (titles.get(unit) ?? []).includes('Light') }).toEqual({ unit, light: true });
  });
});
