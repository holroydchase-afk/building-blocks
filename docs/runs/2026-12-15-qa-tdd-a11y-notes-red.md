# qa-tdd run: SPEC-SITE-A11Y-NOTES failing tests (red), PR 1

Start commit: 3f2103765985cb75b48c39dbd78a249c60acfebb (branch claude/site-a11y-notes).

Wrote `scripts/tests/site-a11y-notes.test.mjs` (A11Y-1..A11Y-6), created `docs/product/A11Y-NOTES-PENDING.md` (batches 2..10, 68 docs; batch 1 = Accordion, AddCard, AddTile, AlertDialog, AppTabBar, Button, Choice, Toast not listed), updated SITE-9 in `scripts/tests/site-pages.test.mjs` (h2 list now ends with Accessibility), and fixed `hasPlaywright()` in `scripts/tests/site-fixture.mjs` (QA-R1).

Pending list check: the 78 pages resolve to 76 docs (Checkbox and Choice share Choice.md; Tiles uses AvatarTile.md); batch 1 plus batches 2..10 is exactly those 76, no extras, none twice.

## Red output (node --test scripts/tests/site-a11y-notes.test.mjs)
```
# tests 102
# pass 3
# fail 99
# skipped 0   (A11Y-6 suite: SKIP, Playwright or its Chromium not installed here)
not ok 1..6   A11Y-1  accessibilityOf / standardsOf: "scripts/site-pages.mjs does not export accessibilityOf|standardsOf"
not ok 7      A11Y-2  sectionsFor with accessibility: got 4 headings, no "Accessibility"
ok 8          A11Y-2  old calls unchanged (regression guard, green on purpose)
not ok 9..20  A11Y-3  Cannot find module 'scripts/a11y-standards.mjs' (ERR_MODULE_NOT_FOUND)
not ok 21     A11Y-4  pageData("Checkbox").doc is undefined, want "Choice"
not ok 22..99 A11Y-4  "<Page>: pageData has no doc (the docs/components base name it used)" (one per page, 78)
ok 100        A11Y-5  pending list format (title, sentence, blank line between batch lines)
ok 101        A11Y-5  no name twice, no batch-1 doc pending
not ok 102    A11Y-5  "pageData has no doc field"
ok 103        A11Y-6  built site # SKIP (no Chromium binary in this sandbox)
```
SITE-9 (node --test --test-name-pattern=SITE-9 scripts/tests/site-pages.test.mjs): sectionsFor 0/1-prop case passes; the four browser cases skip here (no Chromium), so their red is not shown in this sandbox.

## Findings
QA-R1 | P2 | scripts/tests/site-fixture.mjs hasPlaywright | returned true with the playwright package but no downloaded Chromium (PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers missing, downloads disabled), so every browser suite failed in its before hook (site-pages.test.mjs: 89 of 89 failed) instead of skipping; now also checks chromium.executablePath() exists | scripts/tests/site-pages.test.mjs
QA-R2 | P1 | A11Y-6, SITE-9 browser cases | not run here: no Chromium binary in this sandbox; must run where Playwright's Chromium is installed before PR 1 merges | scripts/tests/site-a11y-notes.test.mjs
QA-R3 | P2 | scripts/site-pages.mjs pageData | the Tiles page resolves to AvatarTile.md (its stories `component:`), so its lead, props and Accessibility describe AvatarTile only; AddTile and Tiles look like separate things; spec silent | none
QA-R4 | P2 | docs/components/AddTile.md | its Stories mention is inline at the end of the Accessibility paragraph ("... 64 pt square. Stories: `Tiles.stories.tsx`."), which the contract (drop lines/paragraphs starting with Stories:) does not remove; batch 1 must move it to its own line | none
QA-R5 | P2 | scripts/tests/lean-core-figma.test.mjs CL-16 | fails here before this change ("no merge base with origin/main" in this clone); environmental, not from this PR | scripts/tests/lean-core-figma.test.mjs

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: failing tests for SPEC-SITE-A11Y-NOTES A11Y-1..A11Y-6 (PR 1)
tool: agent-memory | ok | checked accessibility standards WCAG
tool: agent-guard | ok | kill
tool: agent-guard | ok | cost
tool: agent-guard | failed | only-tests (flags docs/product/A11Y-NOTES-PENDING.md, the pending list the caller asked qa-tdd to create; everything else is tests or run logs)
tool: Bash | ok | node --test scripts/tests/site-a11y-notes.test.mjs (red, 99 fail for missing exports/module)
verdict: red
findings: 5
p0: 0
artifact: scripts/tests/site-a11y-notes.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
