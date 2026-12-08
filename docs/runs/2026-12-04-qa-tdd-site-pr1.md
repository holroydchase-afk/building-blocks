# qa-tdd 2026-12-04: failing tests for SITE-1..SITE-3 (SPEC-SITE-REUSABLES PR 1, Track A)

Start commit cf2e95c. Tests: tests/site-reusables.test.ts (SITE-1, SITE-3), scripts/tests/site-reusables-index.test.mjs (SITE-2, builds Storybook into a temp folder, ~15 s; runs in npm test via test:scripts).
Red: SITE-1 globalTypes has 4 extra keys (theme, easy, contrast, os). SITE-2 27 Easy View entries in the built index. SITE-3 green (guard).

QA-R1 | P2 | .github/workflows/ci.yml | npm test runs before build-storybook, so scripts/tests/storybook-front-door.test.mjs (SB-10, SB-11) always skips on CI; SITE-2 avoids this by building itself | scripts/tests/storybook-front-door.test.mjs
QA-R2 | P2 | SPEC-SITE-REUSABLES SITE-3 vs SITE-16..18 | SITE-3 pins tokens.ts, theme.ts, ThemeProvider.tsx blob ids; PR 5 changes them on purpose and must update the pin in its red-first commit; spec is silent on retiring SITE-3 | tests/site-reusables.test.ts
QA-R3 | P2 | .storybook/preview.tsx | spec silent on initialGlobals (easy, contrast, os, theme) and the decorator still reading them, and on stories that set globals; dead toolbar state could linger with SITE-1 green | none
QA-R4 | P2 | scripts/tests/site-reusables-index.test.mjs | adds a ~15 s Storybook build to every npm test run (SITE_SB_INDEX reuses a fresh build) | scripts/tests/site-reusables-index.test.mjs

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: failing tests for SITE-1..SITE-3 (SPEC-SITE-REUSABLES PR 1)
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched storybook toolbar easy view, no past finding covers SITE-1..3
tool: Bash | ok | ran site-jest and site-index 3x each with qa-run3, full jest and test:scripts once
tool: agent-guard | ok | only-tests --base cf2e95c passed
verdict: red
findings: 4
p0: 0
artifact: tests/site-reusables.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
