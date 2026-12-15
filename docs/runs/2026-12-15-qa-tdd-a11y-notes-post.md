# qa-tdd run: SPEC-SITE-A11Y-NOTES post-build check, PR 1

Branch claude/site-a11y-notes, start commit 8284d037dfa085c2f29af058bc7243d076a3f7a0; diff reviewed 3f21037..8284d03 (A11Y-1..A11Y-7).

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 33/0 33/0 33/0, green; 102 tests, 69 skipped (68 pending-doc A11Y-4 cases, plus the A11Y-6 suite: no Chromium here).
- `node --test scripts/tests/site-pages.test.mjs` x1: 11/0, green; 78 browser cases skipped (no Chromium).
- `npm run test:scripts`: 187 pass, 1 fail (CL-16, known QA-R5, fails before this change), 212 skipped/todo.
- jest on the 7 suites that read docs/components: 556 pass, 0 fail. `tsc --noEmit`: clean. `npm run build-site`: builds 78 pages.
- NEW `scripts/tests/site-a11y-notes-post.test.mjs` (23 tests, no browser needed): 22/1, red. The failure is BUG-1 (QA-R6) below.
  The fix (DateStamp.md: move " Stories: `Tiles.stories.tsx`." to its own paragraph) was proven in a scratch copy
  (git archive HEAD plus the new test): 23/0 23/0 23/0, and site-a11y-notes still 33/0. Not applied in the repo (caller's scope).

QA-R4 (AddTile inline Stories) is fixed: AddTile.md now has the Stories line in its own paragraph, and pageData("AddTile").accessibility has no "Stories:".

## Citation review (8 batch-1 docs)
Each WCAG item was read against the Accessibility prose (and the API/Props rows the page also shows). All are backed: Accordion (1.3.1 region/header, 2.1.1 keys, 2.3.3 Reduce Motion, 2.4.7 focus ring, 2.5.8 minTarget, 4.1.2), AddCard (1.4.4 title grows, 2.3.3, 2.5.8, 4.1.2), AddTile (2.5.8 64 pt checked in kit.tsx, 4.1.2), AlertDialog (1.3.1 header/modal, 2.5.8 48 pt, 4.1.2), AppTabBar (1.3.1 tablist, 1.4.1, 1.4.3 4.5:1, 2.5.8, 4.1.2), Button (1.4.3 weakly: "high-contrast words" plus the Do list's 4.5:1), Choice (1.4.1 On/Off word, 2.5.8 56 pt, 4.1.2), Toast (1.4.3 4.5:1, 2.5.8 44 pt, 4.1.2, 4.1.3 live region; 2.2.1 backed only by the durationMs API row, see QA-R7). HIG and Material 3 names are on the allowed lists. New AddTile prose ("plus and word in the accent", default text "Add") matches src/native/kit.tsx.

## Findings
QA-R2 | P1 | A11Y-6, SITE-9 browser cases | still not run: no Chromium binary in this sandbox; owed before PR 1 merges (the new post suite checks the page data one step before the browser) | scripts/tests/site-a11y-notes.test.mjs
QA-R3 | P2 | scripts/site-pages.mjs pageData | Tiles page resolves to AvatarTile.md; unchanged by this PR | none
QA-R5 | P2 | scripts/tests/lean-core-figma.test.mjs CL-16 | fails before this change (no merge base with origin/main in this clone); environmental | scripts/tests/lean-core-figma.test.mjs
QA-R6 | P2 | docs/components/DateStamp.md | inline "Stories: `Tiles.stories.tsx`." at the end of its Accessibility paragraph now shows on the live DateStamp page, because every page with prose gets the Accessibility section, pending docs included (same shape as QA-R4; A11Y-4 skips pending docs so nothing caught it) | scripts/tests/site-a11y-notes-post.test.mjs
QA-R7 | P2 | docs/components/Toast.md | cites 2.2.1 Timing Adjustable, but the Accessibility prose never says how timing adjusts (screen reader never times out, action toasts stay, hover/focus pauses); that is only in the API row; and a plain toast on a phone without a screen reader still lasts a fixed 5 s | none

## Miss logged
pending-scope-blind-spot: pre-build tests checked rendered prose only for non-pending docs, though every page renders its prose.

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: post-build green check for SPEC-SITE-A11Y-NOTES PR 1 (A11Y-1..A11Y-7), diff 3f21037..8284d03
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked a11y AddTile Stories inline WCAG citation (QA-R2..R4 found, none on DateStamp)
tool: qa-run3 | ok | site-a11y-notes 33/0 x3, site-pages 11/0 x1
tool: Bash | ok | new site-a11y-notes-post.test.mjs 22/1 red (QA-R6); 23/0 x3 with the DateStamp fix in a scratch copy
tool: qa-cycle | ok | verify --base 3f21037 exit 0; miss add pending-scope-blind-spot
tool: agent-guard | ok | cost
verdict: red
findings: 5
p0: 0
artifact: scripts/tests/site-a11y-notes-post.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
