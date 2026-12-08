// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-19..SITE-22 (docs/product/SPEC-SITE-REUSABLES.md, PR 6): the four docs-site previews each hold one live example
// with at most one trigger, and that example works. Written first (red) by qa-tdd, 2026-12-04. Never edited to get green.
//
// ===== CONTRACT for the engineer =====
// The preview is what site/main.tsx renders: the FIRST story of each page (scripts/site-pages.mjs pageData().firstStory),
// with its decorators, inside ThemeProvider palette={MONO_PALETTE} os="web". These tests read the page list and first
// story from scripts/site-pages.mjs itself, so a story renamed or reordered is checked the way the site sees it.
// A "trigger" is a host element with role button (accessibilityRole or role) in the first render, other than a disclosure
// header (one that carries accessibilityState.expanded, which belongs to the Accordion itself).
// - Button: exactly one Button; pressing it calls its onPress once (Button is wrapped below to count calls; the wrapper
//   passes every prop through unchanged).
// - Checkbox: exactly one role checkbox; aria-checked false -> true -> false on two presses.
// - Accordion: exactly three headers, the first expanded; press the second -> only the second expanded; press the second
//   twice from the start -> none expanded.
// - Toast (B2): exactly one trigger named "Show toast". Its toast is announced (AccessibilityInfo, iPhone) when it shows
//   and goes away on its own, so 3 presses -> 3 toasts announced in turn and nothing left stuck on screen. Close on the
//   first, press again -> a toast is on screen at once and the new one is announced in turn. No pair of triggers in the
//   first story leaves the second one's toast unshown: given the old story ("Show with an action" stays until closed),
//   pressing it then "Show a message" shows nothing -> red for the right reason.
// The Toast component's queue (CG-6.2, src/native/__tests__/toast.test.tsx) stays as it is; the fix is the story.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React, { type ReactNode } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { MONO_PALETTE, ThemeProvider } from '../src/native';

const ROOT = join(__dirname, '..');

// Count every Button press. Stories import Button from '..' (src/native/index.ts), the module mocked here.
const mockPresses: string[] = [];
jest.mock('../src/native', () => {
  const actual = jest.requireActual('../src/native');
  const R = jest.requireActual('react');
  const Real = actual.Button;
  const Button = (props: Record<string, unknown>) => {
    const onPress = props.onPress as ((...a: unknown[]) => unknown) | undefined;
    return R.createElement(Real, { ...props, onPress: onPress && ((...a: unknown[]) => { mockPresses.push(String(props.label)); return onPress(...a); }) });
  };
  return { ...actual, Button };
});

type Page = { name: string; slug: string; firstStory: string; storyFile: string };
/** The four pages and their first story, read by scripts/site-pages.mjs the same way the site build reads them. */
const PAGES: Page[] = (() => {
  const code = `import { siteData } from ${JSON.stringify(join(ROOT, 'scripts', 'site-pages.mjs'))};
    import { SITE_PAGES } from ${JSON.stringify(join(ROOT, 'scripts', 'site-code-check.mjs'))};
    process.stdout.write(JSON.stringify(siteData(${JSON.stringify(ROOT)}, SITE_PAGES).pages.map(({ name, slug, firstStory, storyFile }) => ({ name, slug, firstStory, storyFile }))));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`site-pages.mjs failed: ${r.stderr}`);
  return JSON.parse(r.stdout) as Page[];
})();
const page = (name: string): Page => {
  const p = PAGES.find((x) => x.name === name);
  if (!p) throw new Error(`no site page ${name}`);
  return p;
};

type Story = { render?: () => ReactNode; decorators?: ((s: () => ReactNode) => ReactNode)[] };
/** Render the first story as site/main.tsx's Preview does. */
function preview(name: string) {
  const p = page(name);
  const mod = require(p.storyFile) as Record<string, Story>;
  const story = mod[p.firstStory];
  if (!story?.render) throw new Error(`${name}: first story ${p.firstStory} has no render`);
  const run = (story.decorators ?? []).reduce<() => ReactNode>((inner, d) => () => d(inner), story.render);
  const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: ReactNode }>;
  return render(<P palette={MONO_PALETTE} dark={false} os="web" followSystem={false}>{run()}</P>);
}

type N = { type: unknown; props: Record<string, any>; parent: N | null }; // eslint-disable-line @typescript-eslint/no-explicit-any
const hosts = (pred: (n: N) => boolean): N[] => (screen.root as unknown as { findAll: (f: (n: N) => boolean) => N[] }).findAll((n) => typeof n.type === 'string' && pred(n));
const roleOf = (n: N) => n.props.accessibilityRole ?? n.props.role;
const isHeader = (n: N) => n.props.accessibilityState?.expanded !== undefined;
const triggers = () => hosts((n) => roleOf(n) === 'button' && !isHeader(n));
const labelOf = (n: N) => String(n.props.accessibilityLabel ?? n.props['aria-label'] ?? '');
const headers = () => hosts((n) => roleOf(n) === 'button' && isHeader(n));
const expanded = () => headers().filter((n) => n.props.accessibilityState.expanded === true).map(labelOf);

beforeEach(() => { mockPresses.length = 0; });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('SITE-19 each preview holds one live example with at most one trigger', () => {
  it('SITE-19 the site has exactly the four pages Button, Checkbox, Accordion, Toast', () => {
    expect(PAGES.map((p) => p.name).sort()).toEqual(['Accordion', 'Button', 'Checkbox', 'Toast']);
  });

  it.each(['Button', 'Checkbox', 'Accordion', 'Toast'])('SITE-19 %s: triggers in the first story <= 1', (name) => {
    preview(name);
    const t = triggers().map(labelOf);
    expect({ name, triggers: t, count: t.length <= 1 }).toEqual({ name, triggers: t, count: true });
  });

  it('SITE-19 Button: exactly one Button, and a press calls its handler once', () => {
    preview('Button');
    const buttons = hosts((n) => roleOf(n) === 'button' || roleOf(n) === 'link');
    expect(buttons.map(labelOf)).toHaveLength(1);
    fireEvent.press(buttons[0] as never);
    expect(mockPresses).toEqual([labelOf(buttons[0]!)]);
  });

  it('SITE-19 Checkbox: exactly one checkbox, no other trigger', () => {
    preview('Checkbox');
    expect(hosts((n) => roleOf(n) === 'checkbox')).toHaveLength(1);
    expect(triggers()).toHaveLength(0);
  });

  it('SITE-19 Accordion: one accordion of exactly three items, no other trigger', () => {
    preview('Accordion');
    expect(headers()).toHaveLength(3);
    expect(triggers()).toHaveLength(0);
  });
});

describe('SITE-20 Checkbox toggles aria-checked', () => {
  it('SITE-20 aria-checked "false" -> press -> "true" -> press -> "false"', () => {
    preview('Checkbox');
    const box = () => hosts((n) => roleOf(n) === 'checkbox')[0]!;
    // The native renderer folds aria-checked into accessibilityState; react-native-web writes it back as the aria-checked attribute.
    const checked = () => box().props['aria-checked'] ?? box().props.accessibilityState?.checked;
    const seen = [String(checked())];
    fireEvent.press(box() as never);
    seen.push(String(checked()));
    fireEvent.press(box() as never);
    seen.push(String(checked()));
    expect(seen).toEqual(['false', 'true', 'false']);
  });
});

describe('SITE-21 Accordion: three items, first open, one open at a time', () => {
  it('SITE-21 first render: three items, only the first expanded', () => {
    preview('Accordion');
    const all = headers().map(labelOf);
    expect(all).toHaveLength(3);
    expect(expanded()).toEqual([all[0]]);
  });
  it('SITE-21 press the second -> only the second expanded (first collapsed)', () => {
    preview('Accordion');
    const all = headers().map(labelOf);
    fireEvent.press(headers()[1] as never);
    expect(expanded()).toEqual([all[1]]);
  });
  it('SITE-21 press the second twice -> no item expanded', () => {
    preview('Accordion');
    fireEvent.press(headers()[1] as never);
    fireEvent.press(headers()[1] as never);
    expect(expanded()).toEqual([]);
  });
});

describe('SITE-22 (B2) Toast: one trigger, nothing stuck', () => {
  let say: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.replaceProperty(Platform, 'OS', 'ios'); // the toast announces itself on iPhone (UX-R1)
    say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    say.mockClear();
  });
  const trigger = (label: string) => triggers().find((n) => labelOf(n) === label);
  const press = (label: string) => { const t = trigger(label); if (!t) throw new Error(`no trigger "${label}"`); fireEvent.press(t as never); };
  const toasts = () => screen.queryAllByTestId('toast');
  /** Let time pass in 1 s steps, up to `ms`. */
  const wait = (ms: number) => { for (let i = 0; i < ms / 1000; i++) act(() => { jest.advanceTimersByTime(1000); }); };

  it('SITE-22 the first story has exactly one trigger, named "Show toast"', () => {
    preview('Toast');
    expect(triggers().map(labelOf)).toEqual(['Show toast']);
  });

  it('SITE-22 press "Show toast" 3 times -> 3 toasts announced in turn, none left stuck on screen', () => {
    preview('Toast');
    press('Show toast'); press('Show toast'); press('Show toast');
    expect(toasts().length).toBeGreaterThanOrEqual(1);
    wait(60000);
    expect(say).toHaveBeenCalledTimes(3);
    expect(toasts()).toHaveLength(0);
  });

  it('SITE-22 close the first toast, press again -> a toast shows at once and the new one is announced', () => {
    preview('Toast');
    press('Show toast'); press('Show toast'); press('Show toast');
    fireEvent.press(screen.getAllByRole('button', { name: /^close$/i })[0]!);
    press('Show toast');
    expect(toasts().length).toBeGreaterThanOrEqual(1);
    wait(60000);
    expect(say).toHaveBeenCalledTimes(4);
    expect(toasts()).toHaveLength(0);
  });

  it('SITE-22 B2: for every pair of triggers (a then b), b\'s toast shows within 15 s without pressing Close', () => {
    preview('Toast');
    const labels = triggers().map(labelOf);
    expect(labels.length).toBeGreaterThanOrEqual(1);
    const stuck: string[] = [];
    for (const a of labels) {
      for (const b of labels) {
        screen.unmount();
        say.mockClear();
        preview('Toast');
        press(a); press(b);
        wait(15000);
        if (say.mock.calls.length < 2) stuck.push(`${a} then ${b}: ${b} never showed`);
      }
    }
    expect(stuck).toEqual([]);
  });
});
