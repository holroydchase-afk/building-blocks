# qa-tdd run, 2026-12-01: component gaps P5 (Avatar, FAB, Skeleton), green 3x

Red first: 217 new tests failed because the three components were not exported (commit [qa:pre]). Green after the build: 218 new tests pass; the full suite was 4590 tests, 3 runs (`--runInBand`, the machine is shared). After ux-reviewer's UX-R1 (red commit, then fix commit) the suite is 4592 tests and was run 3x again; the block below is that re-run.

QA-R3 | P1 | Avatar | ux-reviewer UX-R1: status dot clipped to a sliver by the disc and 11 pt; red test first ([qa:red UX-R1]), fixed in a separate commit ([qa:fix UX-R1]) | src/native/__tests__/avatar.test.tsx

QA-R1 | P2 | avatar.test.tsx | the letters helper used a default query, but the letters are hidden from the accessibility tree on purpose; the test was wrong (now includeHiddenElements). No assertion weakened | src/native/__tests__/avatar.test.tsx

QA-R2 | P2 | avatar.test.tsx | the red test demanded the soft accent fill in every set, but in the pomegranate light high-contrast set neither accent nor ink reaches 7:1 on it (6.46). The component now falls back to a plainer fill there; the test accepts that only in high-contrast sets and still demands 7:1 (4.5:1 otherwise) | src/native/__tests__/avatar.test.tsx

```qa
verdict: green
suite: jest | npx jest --ci --runInBand | 4592/0 4592/0 4592/0
suite: typecheck | npx tsc --noEmit | 1/0 1/0 1/0
suite: lint | npx eslint . | 1/0 1/0 1/0
QA-R3 | P1 | Avatar | UX-R1 status dot clipped and too small; red test then fix | src/native/__tests__/avatar.test.tsx
QA-R1 | P2 | avatar.test.tsx | letters helper missed hidden elements; test fixed, nothing weakened | src/native/__tests__/avatar.test.tsx
QA-R2 | P2 | avatar.test.tsx | no letter colour reaches 7:1 on the soft fill in one high-contrast set; fill falls back, 7:1 still required | src/native/__tests__/avatar.test.tsx
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P5 Avatar, FAB, Skeleton (CG-14, CG-15, CG-16)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 4592/0 x3; typecheck and lint 3x clean
verdict: green
findings: 3
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p5-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
