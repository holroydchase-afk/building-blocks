# qa-tdd 2026-12-04: failing tests for the docs site PR 4 review (UXR-R1..R6, R8, R9) and ARC-R5

Source: docs/runs/2026-12-04-ux-reviewer-site-pr4.md. Tests appended to scripts/tests/site-pages.test.mjs, titled with each ID.
Red (1 run, fresh build-site, Playwright Chromium): 33 new tests fail for the reviewed reasons, 56 existing pass.
Not tested: UXR-R7 (Storybook chrome, later PR). UXR-R10 recorded as a deliberate exception (Chase asked for black and white; SITE-14 keeps the dark page at rgb(0,0,0) within 12).
Browser cases skip on CI's npm test job (no Playwright); UXR-R8, R9 and QA-R1 static cases run there.

QA-R1 | P2 | site Usage code (Button, Toast) | snippets call story helper noop (Toast also Frame) without defining it; copied code throws | scripts/tests/site-pages.test.mjs
QA-R2 | P2 | UXR-R10 dark near pure black | deliberate exception per Chase's black-and-white ask; no change without his call | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: failing tests for docs site PR 4 review findings UXR-R1..R6, R8, R9 and ARC-R5
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-memory | ok | searched site lead, portfolio link, redirect, contrast; no past finding covers them
tool: Bash | ok | ran node --test scripts/tests/site-pages.test.mjs on a fresh build: 56 pass, 33 new fail red
tool: agent-guard | ok | only-tests from f4781c8
tool: agent-guard | ok | cost under 1.00 USD cap
verdict: red
findings: 2
p0: 0
artifact: scripts/tests/site-pages.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
