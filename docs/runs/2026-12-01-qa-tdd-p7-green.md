# qa-tdd run, 2026-12-01: component gaps P7 (App tab bar, Image viewer), green 3x

Red first: 126 of 128 new tests failed because AppTabBar and ImageViewer were not exported (commit [qa:pre]). Green after the build: 128 new tests pass; the full suite is 4500 tests, 3 runs (jest --runInBand).

QA-R1 | P2 | appTabBar.test.tsx, imageViewer.test.tsx | four test bugs found while building, fixed in the test (nothing weakened): the hidden badge was queried without includeHiddenElements; the announce spy kept calls from an earlier test (mockClear); gesture times made a 30 pt drag look like a flick; double tap read Date.now where the component uses touch timestamps | src/native/__tests__/imageViewer.test.tsx

```qa
verdict: green
suite: jest | npx jest --ci --runInBand | 4500/0 4500/0 4500/0
suite: typecheck | npx tsc --noEmit | 1/0 1/0 1/0
suite: lint | npx eslint . | 1/0 1/0 1/0
QA-R1 | P2 | appTabBar and imageViewer tests | four test bugs fixed in the test while building, nothing weakened | src/native/__tests__/imageViewer.test.tsx
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P7 App tab bar and Image viewer (CG-17, CG-18)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 4500/0 x3; typecheck and lint 3x clean
verdict: green
findings: 1
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p7-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
