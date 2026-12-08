Red tests CS2-17..CS2-19 in `src/native/__tests__/statesFollowupsB.test.tsx`, committed `[qa:red BUG-4]`, `[qa:red BUG-5]`, `[qa:red BUG-6]`. 132 tests: 85 red, 47 green (guards). Engineer must regenerate the semantic goldens (`UPDATE_TOKENS=1 npx jest semantic`) after changing disabledFill.

QA-R1 | P2 | tokensExtra.ts disabledFill | equals the enabled c.fill in all 40 sets, so a disabled field fill adds no signal | src/native/__tests__/statesFollowupsB.test.tsx
QA-R2 | P2 | OtpInput disabled | fill drawn on the full-width input behind the gaps, not on each box | src/native/__tests__/statesFollowupsB.test.tsx
QA-R3 | P2 | kit.tsx IconButton, MenuRow, Choice busy | spinner box is a literal 26 or 28, not the icon size at fontScale 2 (should be 56 or 52) | src/native/__tests__/statesFollowupsB.test.tsx

```agentrun
date: 2026-12-03
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for SPEC-COMPONENT-STATES-2 PR B (CS2-17..CS2-19)
tool: agent-memory | ok | searched disabledFill OtpInput spinBox
tool: agent-guard | ok | kill qa-tdd
tool: agent-guard | ok | only-tests --base b48f016
tool: Bash | ok | ran statesFollowupsB.test.tsx once (red); lint clean
verdict: red
findings: 3
p0: 0
artifact: src/native/__tests__/statesFollowupsB.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
