// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR C (M2.3), BUG-7 red: the coverage map (CS2-7..CS2-10, CS2-16 containers). 0 todo rows, every ID cited is a real test title, every n/a says why.
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(__dirname, '..');
const TESTS = __dirname;
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const componentSource = (name: string): string => {
  const own = path.join(SRC, 'components', `${name}.tsx`);
  return fs.existsSync(own) ? fs.readFileSync(own, 'utf8') : read('kit.tsx');
};
type Entry = { pressed: string; disabled: string; busy: string; focus: string; error: string };
const coverage = () => (require('../stateCoverage') as { STATE_COVERAGE: Record<string, Entry> }).STATE_COVERAGE;
const STATES = ['pressed', 'disabled', 'busy', 'focus', 'error'] as const;
const cells = (): Array<[string, (typeof STATES)[number], string]> =>
  Object.entries(coverage()).flatMap(([name, e]) => STATES.map((s) => [name, s, String(e[s])] as [string, (typeof STATES)[number], string]));

describe('CS2-7 the coverage map has no todo rows and no stale batch label', () => {
  it('CS2-7 0 values start with "todo" in any capitalisation', () => {
    const todo = cells().filter(([, , v]) => /^\s*todo/i.test(v)).map(([n, s]) => `${n}.${s}`);
    expect(todo).toEqual([]);
  });
  it('CS2-7 0 values contain the text "batch M1"', () => {
    const stale = cells().filter(([, , v]) => /batch M1/i.test(v)).map(([n, s]) => `${n}.${s}`);
    expect(stale).toEqual([]);
  });
  it('CS2-7 the source of stateCoverage.ts no longer carries the "batch M1" label or a todo helper', () => {
    const src = read('stateCoverage.ts');
    expect(src).not.toMatch(/batch M1/i);
    expect(src).not.toMatch(/const todo\b/);
  });
});

// ----------------------------------------------------------------------------------------------------------
/** Every test title (it, test, describe, each) under __tests__, as one string per file, for ID lookups. */
const titles = (): string => {
  const files = fs.readdirSync(TESTS).filter((f) => /\.test\.tsx?$/.test(f));
  const lines: string[] = [];
  for (const f of files) {
    for (const line of fs.readFileSync(path.join(TESTS, f), 'utf8').split('\n')) {
      if (/\b(?:it|test|describe|eachTheme)(?:\.each\b|\()/.test(line)) lines.push(line);
    }
  }
  return lines.join('\n');
};
const ID = /\b(CS2?-\d+(?:\.\d+)?)\b/g;

describe('CS2-8 every non-n/a value names a test ID that is a real test title', () => {
  const real = titles();
  const claimed = cells().filter(([, , v]) => !/^\s*n\/a/i.test(v));
  it('CS2-8 at least 1 value is a test ID (the map is not all n/a)', () => {
    expect(claimed.length).toBeGreaterThan(0);
  });
  it.each(claimed.map(([n, s, v]) => [`${n} ${s}`, v] as const))('CS2-8 %s: "%s" cites a test ID found in a test title', (_cell, v) => {
    const ids = v.match(ID) ?? [];
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(real).toMatch(new RegExp(`(^|[^\\w-])${id.replace('.', '\\.')}([^\\w.]|$)`, 'm'));
  });
  it('CS2-8 a value with no test ID in it is rejected by this check (probe)', () => {
    expect('todo later'.match(ID)).toBeNull();
    expect('CS-1'.match(ID)).toEqual(['CS-1']);
  });
});

// ----------------------------------------------------------------------------------------------------------
describe('CS2-9 an n/a says why, and cannot hide a disabled prop the component has', () => {
  const na = cells().filter(([, , v]) => /^\s*n\/a/i.test(v));
  it.each(na.map(([n, s, v]) => [`${n} ${s}`, v] as const))('CS2-9 %s: "%s" has a reason of at least 10 characters', (_cell, v) => {
    const m = /^\s*n\/a\s*:\s*(.*)$/is.exec(v);
    expect(m).not.toBeNull();
    expect((m?.[1] ?? '').trim().length).toBeGreaterThanOrEqual(10);
  });
  // The components whose own source declares `disabled?: boolean`.
  const WITH_DISABLED = ['Switch', 'Slider', 'Link', 'Select', 'DatePicker', 'Menu', 'Popover', 'FAB', 'OtpInput'];
  it.each(WITH_DISABLED)('CS2-9 %s declares disabled?: boolean in its source (the list cannot rot)', (name) => {
    expect(componentSource(name)).toMatch(/\bdisabled\?\s*:\s*boolean/);
  });
  it.each(WITH_DISABLED)('CS2-9 %s: disabled is not n/a', (name) => {
    const v = coverage()[name]?.disabled ?? '';
    expect({ component: name, disabled: v }).toEqual({ component: name, disabled: expect.not.stringMatching(/^\s*n\/a/i) });
  });
});

describe('CS2-10 a component with no disabled prop says so, honestly', () => {
  const NO_PROP = ['Accordion', 'Rating', 'SwipeableRow', 'Carousel', 'Avatar', 'Stepper'];
  it.each(NO_PROP)('CS2-10 %s: source declares 0 `disabled?:`', (name) => {
    expect((componentSource(name).match(/\bdisabled\?\s*:/g) ?? []).length).toBe(0);
  });
  it.each(NO_PROP)('CS2-10 %s: disabled is "n/a: " plus a reason that says no disabled prop exists', (name) => {
    const v = coverage()[name]?.disabled ?? '';
    expect(v).toMatch(/^n\/a:\s/);
    expect(v).toMatch(/no disabled prop/i);
  });
});

// ----------------------------------------------------------------------------------------------------------
describe('CS2-16 containers that carry no state of their own say which child does', () => {
  const CONTAINERS = ['Banner', 'BottomSheet', 'Modal', 'Notice', 'Mosaic', 'StickySectionList'];
  const CHILD = /\b(close|action|button|buttons|row|rows|tile|tiles|ImageTile|ImageTiles|item|items|child|children|its)\b/i;
  it.each(CONTAINERS.flatMap((n) => (['pressed', 'focus'] as const).map((s) => [n, s] as const)))('CS2-16 %s %s is "n/a: " with a reason naming the child that carries the state', (name, state) => {
    const v = coverage()[name]?.[state] ?? '';
    expect(v).toMatch(/^n\/a:\s/);
    const reason = v.replace(/^n\/a:\s*/, '');
    expect(reason.length).toBeGreaterThanOrEqual(10);
    expect(reason).toMatch(CHILD);
    expect(reason).toMatch(/\b(its|their|the)\b/i);
  });
});

