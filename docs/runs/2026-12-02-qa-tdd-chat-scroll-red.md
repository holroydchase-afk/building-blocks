# qa-tdd run 2026-12-02: chat append scroll (red)

QA-R1 | P1 | src/chat/MessageList.tsx | appended card in an existing bubble: scrollToEnd or a stale bubble-start scroll instead of scrollTo the new card's top; component wrappers report no layout | src/chat/__tests__/scroll-append.test.tsx
QA-R2 | P1 | src/chat/MessageList.tsx | in-place card update or same-length re-render that changes content height scrolls to end | src/chat/__tests__/scroll-append.test.tsx
QA-R3 | P2 | src/chat/__tests__/scroll-append.test.tsx | real scrollTo clamping, animation timing, RTL not testable in jest | none

```agentrun
date: 2026-12-02
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests CS-1..CS-9 for scroll on append in src/chat
tool: agent-memory | ok | checked chat scroll append, only older chat-replace and carousel findings
tool: agent-guard | ok | kill qa-tdd passed
tool: agent-guard | failed | only-tests tripped on the requested spec note and the uncommitted node_modules symlink, nothing else
verdict: red
findings: 3
p0: 0
artifact: src/chat/__tests__/scroll-append.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
