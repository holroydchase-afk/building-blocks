// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AX-5 (SPEC-SYSTEM-ACCESSIBILITY-2): a source scan over src/native/components, src/chat and src/native/kit.tsx. No
// allowFontScaling={false} (except the documented STAMP_MARK date stamp); every Pressable has an accessibilityRole and an
// accessible name; no hard-coded size under 44 on a Pressable except through theme.minTarget or the allowlist below.
// Reuses lineOf and rootPath from parityHelpers. Written first (red) by qa-tdd, 2026-12-03.
import fs from 'fs';
import path from 'path';
import { lineOf, rootPath } from './parityHelpers';

interface Src { rel: string; text: string }
function walk(dir: string, out: Src[] = []): Src[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!/^(__tests__|stories)$/.test(e.name)) walk(p, out); }
    else if (/\.tsx$/.test(e.name)) out.push({ rel: path.relative(rootPath(), p), text: fs.readFileSync(p, 'utf8') });
  }
  return out;
}
const FILES: Src[] = [
  ...walk(rootPath('src', 'native', 'components')),
  ...walk(rootPath('src', 'chat')),
  { rel: 'src/native/kit.tsx', text: fs.readFileSync(rootPath('src', 'native', 'kit.tsx'), 'utf8') },
];

/** Every `<Pressable ...>` opening tag with its offset and the element body up to the matching </Pressable> (or '' if self-closing). */
function pressables(f: Src): { tag: string; body: string; at: number }[] {
  const out: { tag: string; body: string; at: number }[] = [];
  for (const m of f.text.matchAll(/<Pressable\b/g)) {
    let depth = 0; let i = m.index! + 9;
    for (; i < f.text.length; i++) {
      const ch = f.text[i];
      if (ch === '{') depth++; else if (ch === '}') depth--;
      else if (depth === 0 && ch === '>') break;
    }
    const tag = f.text.slice(m.index!, i + 1);
    const selfClosed = tag.endsWith('/>');
    const end = selfClosed ? -1 : f.text.indexOf('</Pressable>', i);
    out.push({ tag, body: selfClosed || end < 0 ? '' : f.text.slice(i + 1, end), at: m.index! });
  }
  return out;
}
const show = (f: Src, p: { tag: string; at: number }, why: string) => `${f.rel}:${lineOf(f.text, p.at)}  ${why}  ${p.tag.replace(/\s+/g, ' ').slice(0, 70)}`;

/** Documented exceptions: "file:rest-of-line pattern" -> reason. Empty means none are needed. Add only with a reason. */
const SIZE_ALLOW: Record<string, string> = {};
const NAME_ALLOW: Record<string, string> = {};
const ROLE_ALLOW: Record<string, string> = {};
/** A scrim or backdrop with accessible={false} is hidden from screen readers by design (the dialog's own Close is the control). */
const hiddenFromReader = (tag: string) => /\baccessible=\{false\}/.test(tag);
const allowed = (map: Record<string, string>, line: string) => Object.keys(map).some((k) => line.includes(k));

describe('AX-5 scan sanity', () => {
  it('AX-5 the scan sees the components, the chat screens and the kit, and finds many Pressables', () => {
    const rels = FILES.map((f) => f.rel);
    expect(rels).toContain('src/native/kit.tsx');
    expect(rels).toContain('src/native/components/Toast.tsx');
    expect(rels.some((r) => r.startsWith('src/chat/'))).toBe(true);
    expect(FILES.flatMap(pressables).length).toBeGreaterThan(25);
  });
  it('AX-5 the tag reader finds role, label and size in a known snippet (so a pass means something)', () => {
    const f: Src = { rel: 'x.tsx', text: '<Pressable onPress={a} style={{ minHeight: 30 }}><View /></Pressable>' };
    const [p] = pressables(f);
    expect(p!.tag).toContain('minHeight: 30');
    expect(/accessibilityRole|\brole=/.test(p!.tag)).toBe(false);
  });
});

describe('AX-5 text keeps scaling', () => {
  it('AX-5 no allowFontScaling={false} outside the two date-stamp marks (documented in parityScans TYPE-8)', () => {
    const hits: string[] = [];
    for (const f of FILES) for (const m of f.text.matchAll(/allowFontScaling\s*=\s*\{\s*false\s*\}/g)) {
      const tag = f.text.slice(Math.max(0, f.text.lastIndexOf('<Text', m.index!)), m.index! + 200);
      if (/STAMP_MARK/.test(tag.split('>')[0] ?? '')) continue;
      hits.push(`${f.rel}:${lineOf(f.text, m.index!)}`);
    }
    expect(hits).toEqual([]);
  });
});

describe('AX-5 every Pressable has a role and a name', () => {
  it('AX-5 every Pressable has accessibilityRole (or role)', () => {
    const bad: string[] = [];
    for (const f of FILES) for (const p of pressables(f)) {
      const line = show(f, p, 'no role');
      if (!/accessibilityRole\s*=|\brole\s*=/.test(p.tag) && !hiddenFromReader(p.tag) && !allowed(ROLE_ALLOW, line)) bad.push(line);
    }
    expect(bad).toEqual([]);
  });
  it('AX-5 every Pressable has an accessible name: a label prop, accessibilityLabel / aria-label, or visible text inside', () => {
    const bad: string[] = [];
    for (const f of FILES) for (const p of pressables(f)) {
      const named = /accessibilityLabel(ledBy)?\s*=|aria-label(ledby)?\s*=|\blabel\s*=/.test(p.tag) || /<(Txt|Text)\b/.test(p.body) || /\{\s*(children|label|title|text)\s*\}/.test(p.body);
      const line = show(f, p, 'no name');
      if (!named && !hiddenFromReader(p.tag) && !allowed(NAME_ALLOW, line)) bad.push(line);
    }
    expect(bad).toEqual([]);
  });
});

describe('AX-5 no Pressable under 44 pt except through theme.minTarget', () => {
  /** Style text a Pressable can see: its own tag, plus the StyleSheet entries it names as styles.x. */
  function styleText(f: Src, tag: string): string {
    let s = tag;
    for (const m of tag.matchAll(/styles\.(\w+)/g)) {
      const def = new RegExp(`\\b${m[1]}:\\s*\\{([^}]*)\\}`).exec(f.text);
      if (def) s += ` ${def[1]}`;
    }
    return s;
  }
  it('AX-5 no minHeight / minWidth / height / width literal under 44 on a Pressable (inline or in its named style)', () => {
    const bad: string[] = [];
    for (const f of FILES) for (const p of pressables(f)) {
      const s = styleText(f, p.tag);
      for (const m of s.matchAll(/\b(minHeight|minWidth|height|width)\s*:\s*(\d+(?:\.\d+)?)\b(?!\s*[*+])/g)) {
        if (Number(m[2]) >= 44) continue;
        const line = show(f, p, `${m[1]}: ${m[2]}`);
        if (!allowed(SIZE_ALLOW, line)) bad.push(line);
      }
    }
    expect(bad).toEqual([]);
  });
  it('AX-5 the allowlists are short and every entry has a reason', () => {
    for (const map of [SIZE_ALLOW, NAME_ALLOW, ROLE_ALLOW]) {
      expect(Object.keys(map).length).toBeLessThanOrEqual(5);
      for (const reason of Object.values(map)) expect(reason.length).toBeGreaterThan(10);
    }
  });
});
