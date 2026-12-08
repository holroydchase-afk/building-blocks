# qa-tdd chat polish (pre-build)

QA-R1 | P1 | src/chat/builtins.tsx InfoCard | info card has a 2 pt accent (red) edge | src/chat/__tests__/polish.test.tsx
QA-R2 | P2 | src/chat/MessageList.tsx | appended card scrolls flush to its top, no margin | src/chat/__tests__/polish.test.tsx
QA-R3 | P1 | src/chat/ChatScreen.tsx | New chat in its own band above the list | src/chat/__tests__/polish.test.tsx
QA-R4 | P1 | src/chat/Composer.tsx + ChatScreen | two stacked dividers, uneven gutters (16/16/24), Send bottom-aligned | src/chat/__tests__/polish.test.tsx
QA-R5 | P2 | ChatScreen without title | New chat band cannot share a row with a host header (app code) | none

```agentrun
date: 2026-12-02
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests CP-1..CP-14 for chat polish
tool: agent-memory | ok | checked past chat scroll and round2 findings
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-guard | failed | only-tests flags the requested SPEC doc and the node_modules symlink, both intended
verdict: red
findings: 5
p0: 0
artifact: src/chat/__tests__/polish.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
