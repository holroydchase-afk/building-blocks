// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// VIS-BB-1..8 (BB issue #25): the visibility core ships as an MIT SQL template plus conformance kit, like /messenger's relay.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..', '..');
const walk = (d: string): string[] =>
  !existsSync(d) ? [] : readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const read = (rel: string) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8') : '');
const TEMPLATE = 'src/visibility/supabase.sql';
const KIT = 'src/visibility/test.sql';
const DOCS = 'docs/visibility/README.md';
// Same words the source layer's own check bans, plus the SQL-template words (post, circle) from the core's check.
const banned = /\b(hearth|famil(y|ies)|photos?|grandparents?|gammy|pawpaw|circles?|posts?|post_[a-z_]+)\b/i;

describe('VIS-BB-1 template and kit exist', () => {
  it('VIS-BB-1 src/visibility has supabase.sql (the vis schema) and test.sql (the conformance kit)', () => {
    expect(existsSync(join(root, TEMPLATE))).toBe(true);
    expect(existsSync(join(root, KIT))).toBe(true);
    expect(read(TEMPLATE)).toMatch(/create schema if not exists vis\b/i);
  });
});

describe('VIS-BB-2 MIT headers', () => {
  it('VIS-BB-2 every non-test-dir file under src/visibility carries MIT SPDX and the Chase Holroyd copyright, never AGPL', () => {
    const files = walk(join(root, 'src', 'visibility')).filter((f) => !f.includes('__tests__'));
    expect(files.length).toBeGreaterThanOrEqual(3); // template, kit, check
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      const head = text.split('\n').slice(0, 4).join('\n');
      expect(head).toContain('SPDX-License-Identifier: MIT');
      expect(head).toContain('Copyright (C) 2026 Chase Holroyd');
      expect(text).not.toMatch(/AGPL/i);
    }
    expect(docsText()).not.toMatch(/AGPL/i);
  });
});

function docsText() { return read(DOCS); }

describe('VIS-BB-3 no product words', () => {
  it('VIS-BB-3 src/visibility (template, kit, check) and docs/visibility carry no product words', () => {
    const files = [...walk(join(root, 'src', 'visibility')).filter((f) => !f.includes('__tests__')), ...walk(join(root, 'docs/visibility'))];
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const f of files) expect(readFileSync(f, 'utf8')).not.toMatch(banned);
  });
  it('VIS-BB-3 the ported no-product-words check exists as a runnable script', () => {
    const p = 'src/visibility/no-product-words.sh';
    expect(existsSync(join(root, p))).toBe(true);
    expect(read(p)).toMatch(/set -uo pipefail|set -euo pipefail/);
    expect(read(p)).toMatch(/grep/);
  });
  it('VIS-BB-3 the banned-word regex bites: catches posts, lets Postgres and PostgREST through', () => {
    expect('select * from public.posts;').toMatch(banned);
    expect('-- Postgres via PostgREST').not.toMatch(banned);
  });
});

describe('VIS-BB-4 package.json exports', () => {
  const pkg = () => JSON.parse(read('package.json'));
  it('VIS-BB-4 exports ./visibility, and its target exists', () => {
    const e = pkg().exports['./visibility'];
    expect(e).toBeDefined();
    const target = typeof e === 'string' ? e : e.default;
    expect(existsSync(join(root, target))).toBe(true);
    expect(target).toContain('src/visibility/');
  });
  it('VIS-BB-4 exposes the SQL template and kit as ./visibility/supabase.sql and ./visibility/test.sql', () => {
    const ex = pkg().exports;
    expect(ex['./visibility/supabase.sql']).toBe('./src/visibility/supabase.sql');
    expect(ex['./visibility/test.sql']).toBe('./src/visibility/test.sql');
  });
});

describe('VIS-BB-5 docs page', () => {
  it('VIS-BB-5 docs/visibility/README.md names the pieces and says MIT', () => {
    const d = docsText().toLowerCase();
    expect(d.length).toBeGreaterThan(0);
    for (const w of ['registry of kinds', 'can_see', 'narrowing hook', 'conformance kit', 'mit', 'supabase.sql', 'test.sql', 'vis.attach']) expect(d).toContain(w);
    expect(d).toContain('```');
  });
});

describe('VIS-BB-6 kit covers the template', () => {
  const defined = () => [...read(TEMPLATE).matchAll(/create\s+(?:or\s+replace\s+)?function\s+(vis\.[a-z_]+)/gi)].map((m) => (m[1] ?? '').toLowerCase());
  it('VIS-BB-6 the template defines the core functions', () => {
    const d = defined();
    for (const fn of ['vis.sees_item', 'vis.viewer_sees_item', 'vis.can_see', 'vis.attach']) expect(d).toContain(fn);
  });
  it('VIS-BB-6 test.sql references the public entry points (can_see, attach, sees_item)', () => {
    const kit = read(KIT).toLowerCase();
    for (const fn of ['vis.can_see(', 'vis.attach(', 'vis.sees_item(']) expect(kit).toContain(fn);
  });
  it('VIS-BB-6 test.sql references every function the template defines, or is listed as covered through RLS in the kit', () => {
    const kit = read(KIT).toLowerCase();
    const d = defined();
    expect(d.length).toBeGreaterThan(0);
    for (const fn of d) expect(kit).toContain(fn);
  });
});

describe('VIS-BB-7 template shape', () => {
  it('VIS-BB-7 placeholder adapter views and the registry tables are in the template', () => {
    const t = read(TEMPLATE).toLowerCase();
    for (const n of ['vis.item_v', 'vis.audience_v', 'vis.membership_v', 'vis.role_v', 'vis.kinds', 'vis.functions', 'vis.edge_functions']) expect(t).toContain(n);
  });
});

describe('VIS-BB-8 kit is self-contained and rolls back', () => {
  it('VIS-BB-8 test.sql runs in one transaction and rolls back', () => {
    const k = read(KIT).toLowerCase();
    expect(k).toMatch(/^begin;/m);
    expect(k).toMatch(/^rollback;/m);
  });
});
