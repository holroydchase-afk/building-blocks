// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PF-*: the problem-first rule (Chase): a one-line SOLUTION ask with no problem gets a short, playful retort that points back to
// "What problem are you trying to solve?", then the agent builds once it has the problem. One source: cli/problem-first.mjs.
// Written first (red) by qa-tdd. Not covered: a real-model eval transcript (no model in tests; owed, and docs must say so).
// Boundaries: empty, whitespace-only and non-string asks are covered; very long asks and non-English asks are not.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { makeApp, ROOT } from './helpers';
import { INIT, INITIALIZED, line, mcpRun, rpc, type Json } from './mcp-helpers';

const read = (...p: string[]): string => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const QUESTION = 'What problem are you trying to solve?';

/** Loads the single source in a fresh node (the module is plain ESM JS, outside jest's transform). */
function source(): { RULE_TEXT: string; RETORT_EXAMPLES: string[]; needs: Record<string, boolean>; nonString: boolean[] } {
  const file = path.join(ROOT, 'cli', 'problem-first.mjs');
  expect({ exists: fs.existsSync(file) }).toEqual({ exists: true });
  const asks = [...SOLUTION_ONLY, ...PROBLEM_FIRST, '', '   ', 'hi'];
  // Static code: the module path and the asks arrive as argv, so no data is spliced into the code string.
  const code = 'import(process.argv[1]).then((m) => { const needs = {}; for (const a of JSON.parse(process.argv[2])) needs[a] = m.needsProblem(a); console.log(JSON.stringify({ RULE_TEXT: m.RULE_TEXT, RETORT_EXAMPLES: m.RETORT_EXAMPLES, needs, nonString: [m.needsProblem(undefined), m.needsProblem(null), m.needsProblem(42)] })); });';
  const r = spawnSync(process.execPath, ['-e', code, pathToFileURL(file).href, JSON.stringify(asks)], { encoding: 'utf8' });
  expect({ status: r.status, stderr: r.stderr.slice(0, 300) }).toEqual({ status: 0, stderr: '' });
  return JSON.parse(r.stdout);
}

const SOLUTION_ONLY = [
  'Build me a snow globe app with a white polar bear',
  'Make a to-do list app',
  'Create a dashboard with a dark mode toggle',
];
const PROBLEM_FIRST = [
  'My grandmother struggles to read the tiny buttons on her photo app, so I need a bigger share button she can find',
  'Build a reminder screen because users keep forgetting to take their medication, and done means they get one tap to confirm',
  'We need to cut checkout abandonment: when people hit the address form on a phone they give up, so the goal is a form that takes under a minute',
];

describe('PF-1 needsProblem tells a solution-only ask from a problem-first ask', () => {
  it.each(SOLUTION_ONLY)('PF-1 solution-only ask needs a problem: %s', (ask) => {
    expect(source().needs[ask]).toBe(true);
  });
  it.each(PROBLEM_FIRST)('PF-1 problem-first ask does not: %s', (ask) => {
    expect(source().needs[ask]).toBe(false);
  });
  it('PF-1 boundaries: empty, whitespace and non-string asks never throw and are not a solution ask (false)', () => {
    const s = source();
    expect([s.needs[''], s.needs['   ']]).toEqual([false, false]);
  });
  it('PF-1 boundaries: non-string input (undefined, null, 42) returns false instead of throwing', () => {
    expect(source().nonString).toEqual([false, false, false]);
  });
});

describe('PF-2 RULE_TEXT is one short rule that prescribes the retort', () => {
  it('PF-2 contains the question and is under 400 characters', () => {
    const { RULE_TEXT } = source();
    expect(RULE_TEXT).toContain(QUESTION);
    expect(RULE_TEXT.length).toBeLessThan(400);
  });
  it('PF-2 tells the agent to reply with a short playful retort first and to build once it has the problem', () => {
    const { RULE_TEXT } = source();
    expect(RULE_TEXT).toMatch(/retort|playful/i);
    expect(RULE_TEXT).toMatch(/build/i);
  });
});

describe('PF-3 the retort examples are short, on point and never rude', () => {
  it('PF-3 there are exactly 3, each 1 to 2 sentences, each with the question', () => {
    const { RETORT_EXAMPLES } = source();
    expect(RETORT_EXAMPLES).toHaveLength(3);
    for (const r of RETORT_EXAMPLES) {
      expect(r).toContain(QUESTION);
      const sentences = r.split(/(?<=[.!?])\s+/).filter(Boolean);
      expect({ r, ok: sentences.length >= 1 && sentences.length <= 2 }).toEqual({ r, ok: true });
    }
  });
  it('PF-3 none uses a rude word', () => {
    const { RETORT_EXAMPLES } = source();
    for (const r of RETORT_EXAMPLES) expect(r).not.toMatch(/\b(stupid|dumb|idiot|moron|shut up|damn|hell|crap|wtf|ridiculous|pathetic|useless|lazy)\b/i);
  });
});

describe('PF-4 one source: the same rule text is everywhere an agent reads', () => {
  it('PF-4 AGENT.md carries RULE_TEXT verbatim and links recipe 0', () => {
    const a = read('AGENT.md');
    expect(a).toContain(source().RULE_TEXT);
    expect(a).toContain('docs/recipes/00-problem-first.md');
  });
  it('PF-4 llms.txt (generated) carries RULE_TEXT, and gen-llms --check passes', () => {
    expect(read('llms.txt')).toContain(source().RULE_TEXT);
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'gen-llms.mjs'), '--check'], { encoding: 'utf8' });
    expect({ status: r.status, err: r.stderr.slice(0, 200) }).toEqual({ status: 0, err: '' });
  });
  it('PF-4 AGENTS.md, when present, carries RULE_TEXT too', () => {
    if (!fs.existsSync(path.join(ROOT, 'AGENTS.md'))) return;
    expect(read('AGENTS.md')).toContain(source().RULE_TEXT);
  });
  it('PF-4 the MCP initialize result carries RULE_TEXT as instructions', async () => {
    const s = await mcpRun({ cwd: makeApp(), input: [INIT, INITIALIZED].map(line).join('') });
    const init = s.replies.find((x) => x.id === 1)?.result as Json;
    expect(String(init?.instructions ?? '')).toContain(source().RULE_TEXT);
  });
  it('PF-4 add_component and get_component descriptions carry the rule in one line, and the question', async () => {
    const s = await mcpRun({ cwd: makeApp(), input: [INIT, INITIALIZED, rpc(2, 'tools/list')].map(line).join('') });
    const list = ((s.replies.find((x) => x.id === 2)?.result as Json)?.tools ?? []) as Array<{ name: string; description: string }>;
    for (const n of ['add_component', 'get_component']) {
      const d = list.find((t) => t.name === n)?.description ?? '';
      expect({ n, hasQuestion: d.includes(QUESTION), oneLine: !d.includes('\n') }).toEqual({ n, hasQuestion: true, oneLine: true });
    }
    for (const n of ['list_components', 'search_components']) {
      expect(list.find((t) => t.name === n)?.description).toBeTruthy();
    }
  });
});

describe('PF-5 recipe 0 exists, is indexed and says what a good problem looks like', () => {
  it('PF-5 docs/recipes/README.md indexes 00-problem-first.md', () => {
    expect(read('docs', 'recipes', 'README.md')).toContain('00-problem-first.md');
  });
  it('PF-5 the recipe has the rule, 3 retorts, who/what hurts/what done looks like, the next steps and the owed eval', () => {
    const t = read('docs', 'recipes', '00-problem-first.md');
    const s = source();
    expect(t).toContain(s.RULE_TEXT);
    for (const r of s.RETORT_EXAMPLES) expect(t).toContain(r);
    expect(t).toMatch(/\bwho\b/i);
    expect(t).toMatch(/hurts/i);
    expect(t).toMatch(/done looks like/i);
    expect(t).toContain('list_components');
    expect(t).toContain('add_component');
    expect(t).toMatch(/eval/i);
    expect(t).toMatch(/real model|owed/i);
  });
});

describe('PF-6 the rule stays name-free (public repo)', () => {
  it('PF-6 the source, recipe and rule text name no person or product', () => {
    const files = ['cli/problem-first.mjs', 'docs/recipes/00-problem-first.md', 'docs/recipes/README.md'];
    for (const f of files) {
      expect({ f, exists: fs.existsSync(path.join(ROOT, f)) }).toEqual({ f, exists: true });
      // The standard SPDX/Copyright header lines are allowed to carry the author's name.
      const body = read(f).split('\n').filter((l) => !/^\s*(\/\/|#|<!--|\*)?\s*(SPDX-License-Identifier|Copyright)\b/i.test(l)).join('\n');
      expect(body).not.toMatch(/\b(Chase|Hearth|Holroyd)\b/);
    }
  });
});

describe('PF-7 the copy keeps the playful voice, the escape hatch and the examples (POS-R1..R3)', () => {
  it('PF-7 RULE_TEXT stays under 400 characters yet says sassy, never rude, do not refuse or lecture, and the explore escape', () => {
    const { RULE_TEXT } = source();
    expect(RULE_TEXT.length).toBeLessThan(400);
    expect(RULE_TEXT).toMatch(/sassy/i);
    expect(RULE_TEXT).toMatch(/never rude/i);
    expect(RULE_TEXT).toMatch(/do not refuse or lecture/i);
    expect(RULE_TEXT).toMatch(/refuse/i);
    expect(RULE_TEXT).toMatch(/just want to explore/i);
  });
  it('PF-7 the first retort names the polar bear and says "I\'m in"', () => {
    const { RETORT_EXAMPLES } = source();
    expect(RETORT_EXAMPLES[0]).toMatch(/polar bear/i);
    expect(RETORT_EXAMPLES[0]).toContain("I'm in");
  });
  it('PF-7 no retort uses "before the horse", and each still ends in the exact question', () => {
    const { RETORT_EXAMPLES } = source();
    for (const r of RETORT_EXAMPLES) {
      expect(r).not.toMatch(/before the horse/i);
      expect(r.endsWith(QUESTION)).toBe(true);
    }
  });
});
