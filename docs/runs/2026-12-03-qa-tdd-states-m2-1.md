# qa-tdd, SPEC-COMPONENT-STATES-2 PR A (M2.1), pre-build

Red tests CS2-1..CS2-6 in `src/native/__tests__/statesFollowupsA.test.tsx`, committed as `[qa:red BUG-1]`, `[qa:red BUG-2]`, `[qa:red BUG-3]`. 95 tests: 48 red, 47 green (the guards).

QA-R1 | P1 | Select, DatePicker show() | a disabled trigger opens by ArrowDown or a direct onPress; disabled is only the Pressable prop | src/native/__tests__/statesFollowupsA.test.tsx
QA-R2 | P1 | Menu, Popover show() and Menu defaultOpen | a disabled Menu opens with defaultOpen and by direct onPress; Popover by direct onPress | src/native/__tests__/statesFollowupsA.test.tsx
QA-R3 | P2 | Tabs segmented | a selected disabled tab is drawn with the accent pill, not disabledFill, in all 40 sets | src/native/__tests__/statesFollowupsA.test.tsx
QA-R4 | P1 | Tabs web tabIndex | a selected disabled tab is the only tab stop (tabIndex 0), so the strip focuses a dead control; all-disabled has no stop-free state | src/native/__tests__/statesFollowupsA.test.tsx
QA-R5 | P2 | spec CS2-6 | the ArrowRight skip and the underline disabled ink 3:1 already pass today, so they are regression guards, not red tests | none

```agentrun
date: 2026-12-03
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for CS2-1..CS2-6 (SPEC-COMPONENT-STATES-2 PR A)
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | checked disabled tabs select against past findings
tool: Bash | ok | ran statesFollowupsA.test.tsx once, 48 failed 47 passed
tool: agent-guard | ok | only-tests
verdict: red
findings: 5
p0: 0
artifact: src/native/__tests__/statesFollowupsA.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
