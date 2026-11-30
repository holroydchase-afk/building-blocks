// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-6 (SPEC-BB-THEME, BB-B): the seed app's source scans (typeLint TYPE-5/8, redesignLint RD-2..RD-8, font FONT-2/3,
// designSystem DS-13, themes RD-94/99/112, FRUIT-3), pointed at the library's own source (src/native, no tests, no
// stories). Each failure lists file:line. Written by qa-tdd, 2026-11-30.
import fs from 'fs';
import path from 'path';
import FRUIT from '../../../tests/fixtures/fruit-palettes.json';
import { lineOf, nativeSources, readRoot, rootPath } from './parityHelpers';

const SRC = nativeSources();
const TOKENS = 'src/native/tokens.ts';
const KIT = 'src/native/kit.tsx';

/** Every match as "file:line  text", over the given files (default all library sources). */
function find(re: RegExp, files = SRC, skip: (rel: string) => boolean = () => false): string[] {
  const out: string[] = [];
  for (const f of files) {
    if (skip(f.rel)) continue;
    for (const m of f.text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`))) {
      out.push(`${f.rel}:${lineOf(f.text, m.index!)}  ${m[0].replace(/\s+/g, ' ').slice(0, 80)}`);
    }
  }
  return out;
}
const only = (rel: string) => SRC.filter((f) => f.rel === rel);

/** Stories, as sources too (they are shipped in the catalog). */
function stories() {
  const dir = rootPath('src', 'native', 'stories');
  return fs.readdirSync(dir).filter((n) => /\.tsx?$/.test(n)).map((n) => ({ rel: `src/native/stories/${n}`, text: fs.readFileSync(path.join(dir, n), 'utf8') }));
}

describe('scan sanity', () => {
  it('the scan sees the library: kit, tokens, theme, provider', () => {
    const names = SRC.map((f) => f.rel);
    for (const n of [KIT, TOKENS, 'src/native/theme.ts', 'src/native/ThemeProvider.tsx']) expect(names).toContain(n);
    expect(stories().length).toBeGreaterThan(10);
  });
});

describe('TYPE-5 lint: no text size outside the named scale', () => {
  it('TYPE-5 no fontSize or lineHeight set to a number literal outside tokens.ts (library source)', () => {
    expect(find(/\b(fontSize|lineHeight)\s*:\s*-?\d+/, SRC, (r) => r === TOKENS)).toEqual([]);
  });
  it('TYPE-5 no fontSize or lineHeight literal in the stories either (they show the kit, not their own scale)', () => {
    expect(find(/\b(fontSize|lineHeight)\s*:\s*-?\d+/, stories())).toEqual([]);
  });
  it('TYPE-5 no old multiplied scale: no t.base, t.title, t.display, t.line, typeScale( or a GALLERY_TYPE; no `bigText` (it is easyView)', () => {
    expect(find(/\bt\.(base|title|display|line)\b|\btypeScale\s*\(|\bGALLERY_TYPE\b|\bbigText\b/i, [...SRC, ...stories()])).toEqual([]);
  });
  it('TYPE-5 no Txt variant "strong", "title", "display" or "muted"', () => {
    expect(find(/<Txt\b[^>]*?\bvariant=\{?["'](strong|title|display|muted)["']/, [...SRC, ...stories()])).toEqual([]);
  });
});

describe('TYPE-8 text keeps growing with the phone\'s text size', () => {
  it('TYPE-8 allowFontScaling={false} only on the two STAMP_MARK texts', () => {
    const all = find(/allowFontScaling=\{false\}/);
    const stamp = find(/<Text\b[^>]*?allowFontScaling=\{false\}[^>]*?STAMP_MARK[^>]*>|<Text\b[^>]*?STAMP_MARK[^>]*?allowFontScaling=\{false\}[^>]*>/);
    expect({ total: all.length, onStamp: stamp.length }).toEqual({ total: 2, onStamp: 2 });
    expect(find(/allowFontScaling\s*[:=]\s*\{?\s*false/, stories())).toEqual([]);
  });
});

describe('FONT-2 / FONT-3 weight comes from the font, never fontWeight', () => {
  it('FONT-3 no fontWeight in the library outside theme.ts (where the system-font fallback sets it)', () => {
    expect(find(/fontWeight\s*:/, SRC, (r) => r === 'src/native/theme.ts')).toEqual([]);
  });

  it('RD-55 no Bold or heavier weight anywhere: no 700/800/900/"bold" fontWeight and no Bold family', () => {
    expect(find(/fontWeight:\s*['"]?(700|800|900|bold)['"]?|FONT\.bold|_(700|800|900)\w*/i, [...SRC, ...stories()])).toEqual([]);
  });

  it('FONT-2 no <Text> in the kit is left without the theme\'s font: its style comes from the named style (type(...) / text(...))', () => {
    const f = only(KIT)[0]!;
    const offenders: string[] = [];
    for (const m of f.text.matchAll(/<Text\b/g)) {
      let depth = 0; let i = m.index! + 5;
      for (; i < f.text.length; i++) {
        const ch = f.text[i];
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        else if (depth === 0 && ch === '>') break;
      }
      const props = f.text.slice(m.index!, i);
      if (/\btype\(|\btext\(|\bstyle=\{\[?\s*v\b|\.\.\.(type|text)\b/.test(props)) continue;
      // the fixed stamp mark carries its own size and the theme's font beside it
      if (/\bSTAMP_MARK\b/.test(props)) continue;
      // a style held in a const built from the named style is as good
      const named = /style=\{(\w+)\}/.exec(props)?.[1];
      if (named && new RegExp(`const ${named} = \\[(type|text)\\(`).test(f.text)) continue;
      offenders.push(`${KIT}:${lineOf(f.text, m.index!)} ${props.replace(/\s+/g, ' ').slice(0, 90)}`);
    }
    expect(offenders).toEqual([]);
  });

  it('FONT-1 no network for a font: no font URL, no fetch and no CDN anywhere in the library source', () => {
    expect(find(/https?:\/\/[^\s'")]+\.(ttf|otf|woff2?)|fonts\.(googleapis|gstatic)\.com/i, [...SRC, ...stories()])).toEqual([]);
  });
});

describe('BBT-18 no network in the library', () => {
  it('BBT-18 no fetch, XMLHttpRequest, WebSocket, axios or sendBeacon in src/native', () => {
    expect(find(/\bfetch\s*\(|XMLHttpRequest|new WebSocket|\baxios\b|sendBeacon|from ['"](node:)?https?['"]/, [...SRC, ...stories()])).toEqual([]);
  });
  it('BBT-18 no analytics or telemetry names in src/native', () => {
    expect(find(/analytics|telemetry|sentry|amplitude|mixpanel|segment\.com/i, [...SRC, ...stories()])).toEqual([]);
  });
});

describe('RD-3 / RD-94 / RD-99 colours come from the tokens only', () => {
  it('RD-3 no component hard-codes a theme accent hex (old or new); tokens.ts is the only home', () => {
    const accents = ['B23A1E', 'FF8A65', '2E7D4F', '6FCF97', '8E3A8F', 'D9A0E0', 'A4421F', 'F4A47F', '2D6A4E', '8FD1AE', '5A3EA6', 'C5B3F5', 'AD371D', '276B43', '3B6120', 'B4D16A', 'A3172F', 'FF8597', '2F5419', '7ED69B', 'B3D25B'];
    for (const f of Object.values(FRUIT as unknown as Record<string, { light: { accent: string }; dark: { accent: string } }>)) accents.push(f.light.accent.slice(1), f.dark.accent.slice(1));
    expect(find(new RegExp(`#(${accents.join('|')})\\b`, 'i'), [...SRC, ...stories()], (r) => r === TOKENS)).toEqual([]);
  });

  it('RD-94 no tan paper value (#F1E9D2, #14100D, #E6DFC9, #DBD4BF) remains anywhere in the library or docs/design', () => {
    expect(find(/#(F1E9D2|14100D|E6DFC9|DBD4BF)\b/i, [...SRC, ...stories()])).toEqual([]);
  });

  it('RD-99 the retired Forest and Plum themes appear nowhere (names or hexes)', () => {
    expect(find(/\b(forest|plum)\b|#(2E7D4F|276B43|6FCF97|8E3A8F|D9A0E0)\b/i, [...SRC, ...stories()])).toEqual([]);
  });

  it('RD-112 / FRUIT-3 none of the retired Avocado or Pomegranate values remain in the library, stories or docs/design', () => {
    const OLD = /#(EEEFD3|E2E4C4|D2D5B1|1B2113|525A40|3B6120|10140C|1B2015|2E3524|EEF0DE|ADB599|B4D16A|B3D25B|F5EADF|EBDDD0|DDCDBE|22161A|62504F|A3172F|170D10|24171A|3A272B|F5E9E6|BBA7A6|FF8597)\b/i;
    const design = rootPath('docs', 'design');
    const docs = fs.readdirSync(design).map((n) => path.join(design, n)).filter((p) => fs.statSync(p).isFile()).map((p) => ({ rel: path.relative(rootPath(), p), text: fs.readFileSync(p, 'utf8') }));
    expect(find(OLD, [...SRC, ...stories(), ...docs])).toEqual([]);
  });

  it('RD-3 the kit holds no colour literal of its own except the solid dark image chip (every other colour is a theme token)', () => {
    const hits = find(/#[0-9a-fA-F]{6}\b|rgba?\(/g, only(KIT));
    const bad = hits.filter((h) => !/CHIP_(BG|EDGE|INK)\s*=/.test(only(KIT)[0]!.text.split('\n')[Number(/:(\d+)\s/.exec(h)![1]) - 1] ?? ''));
    expect(bad).toEqual([]);
  });

  it('RD-4 a spinner is never the accent colour', () => {
    expect(find(/<ActivityIndicator[^>]*color=\{c\.accent\}/)).toEqual([]);
  });
});

describe('RD-6 outline symbols only', () => {
  it('RD-6 no SF ".fill" symbol and no filled Material name in the kit', () => {
    // EF-HE-2: the one exception is the radio's picked ring, a filled circle in the accent.
    expect(find(/sf:\s*['"][\w.]+\.fill['"]|ios:\s*['"][\w.]+\.fill['"]/).filter((h) => !/^src\/native\/kit\.tsx:\d+\s+sf: 'checkmark\.circle\.fill'$/.test(h))).toEqual([]);
    expect(find(/md:\s*['"]\w+_filled['"]/)).toEqual([]);
  });
  it('RD-6 no symbol asks for a heavier weight than regular', () => {
    expect(find(/<SymbolView[^>]*weight=\{?['"](medium|semibold|bold|heavy|black)['"]/)).toEqual([]);
  });
});

describe('RD-8 / DS-13 corners stay on the scale', () => {
  // Deliberate difference (ruled in the BB-B report): the seed names the photo spot's 14 pt corner as a constant; the
  // library writes the same 14 in the style. The value is on the scale (the iPhone dialog corner); only the form differs.
  it('DS-13 (adapted) the kit uses only the corner tokens, except the add-card spot\'s own 14 pt corner (same value as the seed\'s constant)', () => {
    const hits = find(/borderRadius:\s*\d+/, only(KIT));
    expect(hits).toEqual([]);
    const kit = only(KIT)[0]!.text;
    expect(/const SPOT_CORNER = 14;/.test(kit)).toBe(true);
    expect(/\bspot:\s*\{[^}]*borderRadius:\s*SPOT_CORNER\b/.test(kit)).toBe(true);
  });
  it('RD-8 across the library every borderRadius literal is 0, 4, 12, 14 (iPhone dialog), 16, 28 (Android dialog), 999, or a true circle; no 10 or 20; no RADIUS.large', () => {
    const offenders: string[] = [];
    for (const f of SRC) {
      for (const m of f.text.matchAll(/borderRadius:\s*(\d+)/g)) {
        const r = Number(m[1]);
        if ([0, 4, 12, 14, 16, 28, 999].includes(r)) continue;
        const around = f.text.slice(Math.max(0, m.index! - 120), m.index! + 120);
        if (new RegExp(`width:\\s*${r * 2}\\b`).test(around)) continue;
        offenders.push(`${f.rel}:${lineOf(f.text, m.index!)} borderRadius: ${r}`);
      }
    }
    expect(offenders).toEqual([]);
    expect(find(/RADIUS\.large/)).toEqual([]);
  });
});

describe('BBT-6 the library holds no product word', () => {
  // The words are joined so this file does not hold them itself.
  const BAD = new RegExp(['hear' + 'th', 'grand' + 'parent', 'post' + 'card', 'fam' + 'ily', 'cir' + 'cles?'].map((w) => (w.startsWith('fam') || w.startsWith('cir') ? `\\b${w}\\b` : w)).join('|'), 'i');
  const strip = (t: string) => t.replace(/['"][\w.]*circle[\w.]*['"]|font[-_. ]?fam\w+|\bfam\w*(?=['"]?\s*:)|\.fam\w+|['"]fam\w+['"]/gi, '');
  it('no seed-app word in the library source, the stories, docs/design or the parity tests written for it', () => {
    const dir = rootPath('src', 'native', '__tests__');
    const mine = fs.readdirSync(dir).filter((n) => /^parity/.test(n) && n !== 'parityScans.test.ts').map((n) => ({ rel: `src/native/__tests__/${n}`, text: strip(fs.readFileSync(path.join(dir, n), 'utf8')) }));
    const lib = [...SRC, ...stories()].map((f) => ({ rel: f.rel, text: strip(f.text) }));
    expect(find(BAD, lib)).toEqual([]);
    // the tests may say "font family", never a product word
    expect(find(new RegExp(['hear' + 'th', 'grand' + 'parent', 'post' + 'card'].join('|'), 'i'), mine)).toEqual([]);
    expect(readRoot('docs', 'design', 'themes.css')).not.toMatch(BAD);
    expect(readRoot('docs', 'design', 'tokens.json')).not.toMatch(BAD);
  });
});
