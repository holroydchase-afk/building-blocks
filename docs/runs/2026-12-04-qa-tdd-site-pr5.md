# qa-tdd 2026-12-04: failing tests for SITE-16..SITE-18 (SPEC-SITE-REUSABLES PR 5, Track B slots)

Start commit 8a727c2. Red commit 13224ad `[qa:pre]`. Tests: tests/site-slots.test.tsx (SITE-16..18), tests/site-reusables.test.ts (SITE-3 widened), fixture tests/fixtures/site18-exports-main.json (runtime export names of every package entry at main).
Red: 11 of 31 fail because ThemeProvider ignores `palette` (dark c.bg #131210, light #F7F7F4). Green guards already: SITE-16 defaults (40 sets, seed and semantic goldens), partial-palette fallback, preset 44/48, easyView shim, exports additions only. Rest of jest 10889/0 x3, test:scripts 116/0 x3.
SITE-3 change: blob-id pins and `git diff main` replaced by defaults-unchanged and exports-additions-only (closes QA-R2 of the PR 1 run).

QA-R1 | P1 | SPEC-SITE-REUSABLES SITE-17 | palette shape unspecified; tests pin `{ light: Colors; dark: Colors }`, complete or fallback, and palette wins over `theme` | tests/site-slots.test.tsx
QA-R2 | P2 | SPEC-SITE-REUSABLES SITE-17 | spec silent on whether semantic roles and extras follow the palette; a black and white preview reading `semantic` would stay Paper | none
QA-R3 | P2 | tests/site-slots.test.tsx SITE-18 | export diff counts runtime names only; removed type-only exports (ThemePreset, Colors) are caught by tsc in products, not here | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: failing tests for SITE-16..SITE-18 (SPEC-SITE-REUSABLES PR 5)
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched palette preset ThemeProvider, past QA-R2 (SITE-3 pins) applies and is resolved here
tool: Bash | ok | ran jest, site-slots, others and test:scripts 3x each with qa-run3
tool: agent-guard | ok | only-tests --base 8a727c2 passed
verdict: red
findings: 3
p0: 0
artifact: tests/site-slots.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
