# qa-tdd run: chat component-update (CR-1..CR-14), pre-build red

QA-R1 | P2 | SPEC-CHAT-LAYER | a `component` event reusing an existing id: replace or append is undecided; tests silent | none
QA-R2 | P2 | CR-13 | the update-only and same-text announce tests and CR-7 ignored-id cases pass today by accident; they are guards, not red | src/chat/__tests__/replace-react.test.tsx
QA-R3 | P2 | tooling | only-tests guard flags the requested spec note and the node_modules symlink | none

```agentrun
date: 2026-12-02
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for ChatEvent component-update replace by id (CR-1..CR-14) plus spec note
tool: agent-memory | ok | searched chat component update
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-guard | failed | only-tests flags the requested spec note and node_modules symlink
verdict: red
findings: 3
p0: 0
artifact: src/chat/__tests__/replace.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
