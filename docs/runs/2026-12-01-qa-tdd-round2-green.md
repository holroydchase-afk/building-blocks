# qa-tdd round 2 green, building-blocks cycle (2026-12-01)

Start commit 2901bc4c98394e7b01689f9e9e740f31c72a9565. Branch claude/project-thread-51l710, nothing committed.

## Test fixes (both were my tests' mistakes, logged as test bugs)
- UX-R12 Divider plain: the plain Divider is aria-hidden by design (CG-9.1), so the query now passes `includeHiddenElements: true`. Mutation check: with the 8 pt margins set to 0 both Divider cases fail; restored, they pass.
- UX-R13 FAB frame: the walk started at the FAB pressable, whose own minHeight is the 44 pt target. It now starts at the FAB's parent and requires the tallest ancestor height to equal PHONE_HEIGHT (700), the Frame in helpers.tsx. Mutation check: frame set to 420 fails; restored, passes.

## Review of the engineer's edits to older tests (13 files in src/ and tests/)
All accepted as contract updates (CLAUDE.md two-tier rule: baseline 44, Easy view preset 48):
- MIN_TARGET to BASE_TARGET (44) in react, a11yGaps, components, imageMosaic, kitGaps1, kitGaps1Review, kitGaps2, kitMore, parityKit, tiles; 48 to 44 literals in chat review1 and tests/create-app generated. Floors move with the contract; each still asserts a minimum target on the same control.
- Easy view 60 to 48 in kitGaps1, kitGaps1Review, kitGaps2, kitGaps2Review, kitMore: Easy view is now 48 and theme.minTarget is 48 when easyView is on (theme.ts).
- foundation CG-0.2 lost its `{ easyView: true }` case because it asserted minTarget 44 in Easy view, which is no longer true. Coverage is kept: cycleRound2 asserts `[buildTheme().minTarget, buildTheme({ easyView: true }).minTarget]` equals `[44, 48]`.
- Weak spot found: kitGaps1Review "the doc names 48" matched any "48", which the old doc text already had. I tightened it to `/48 pt in Easy view/` (the second assertion still rejects "48 pt tall in every view").
- No change lowered a contrast, label, text-scaling or Easy-view type-size assertion. Rejected: none, restored: none.

## Green results (npm test = jest --ci plus node --test scripts)
Run 1: jest 179 suites, 8516 tests passed; scripts 86 passed, 0 failed.
Run 2: jest 179 suites, 8516 passed; scripts 86 passed.
Run 3: jest 179 suites, 8516 passed; scripts 86 passed. No flake.
`npm run lint` clean, `npm run typecheck` clean, `node scripts/check-private.mjs` clean.

Not covered: device and screen-reader checks (no device here); round-2 findings QA-R1 to QA-R7 from the red log are now green; QA-R9 (trivially-holding tests for Skeleton, Progress, Spinner, StickySectionList) is still open, confirm on device.

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: round 2 fix two tests, review engineer edits to older tests, full npm test 3x
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | not run, no new finding needed lookup
verdict: green
findings: 1
p0: 0
artifact: src/native/__tests__/cycleRound2.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```

```qa
verdict: green
suite: npm-test-jest | npm test (jest --ci, 179 suites, 8516 tests) | 8516/0 8516/0 8516/0
suite: npm-test-scripts | npm test (node --test scripts/tests, 86 tests) | 86/0 86/0 86/0
suite: lint-typecheck-private | npm run lint; npm run typecheck; node scripts/check-private.mjs | 1/0 1/0 1/0
QA-R9 | P2 | Skeleton, Progress, Spinner, StickySectionList | contrast and target tests hold trivially (no text or tappable control); confirm on device | src/native/__tests__/cycleRound2.test.tsx
QA-R10 | P2 | kitGaps1Review SearchField doc test | assertion /48/ matched text already present before the change, so it proved nothing; tightened to /48 pt in Easy view/ | src/native/__tests__/kitGaps1Review.test.tsx
```
