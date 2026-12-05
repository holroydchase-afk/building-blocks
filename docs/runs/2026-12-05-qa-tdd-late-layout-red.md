# qa-tdd run: late card layout scroll (CS-16..CS-19), red

Test file: `src/chat/__tests__/scroll-late-layout.test.tsx` (new; no src file touched). Start commit fa2d0471.
Command: `npx jest src/chat/__tests__/scroll-late-layout.test.tsx`, 1 run (pre-build, red).

| Test | Result | Reason |
|---|---|---|
| CS-16 | red | contentSizeChange before the new card's layout already calls scrollToEnd (before: end 1, scrollTo 0); after the late layout there is no scrollTo. Expected 0 calls then exactly one scrollTo in range. |
| CS-17 | red | scrollTo fires at contentSizeChange (before: 1) and lands at y 52 (bubble top fallback) instead of 526 (bubble y + part y - SPACE.md) after the late layout. |
| CS-18 | green (guard) | reader scrolled away: 0 calls today; must stay 0. |
| CS-19 | green (guard) | re-layout of older cards never scrolls today; must stay 0. |

Note: the jest run shows scrollToEnd at CS-16 (partBox missing, bubble layout present) while CS-17 shows the bubble-top scrollTo; both are the same bug, scrolling before the new card's layout is known.

Not covered: real scrollTo clamping, animation timing, RTL (not testable in jest); CS-9 style end-to-end through ChatScreen for the late order.

```agentrun
date: 2026-12-05
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for late card layout after contentSizeChange (CS-16..CS-19)
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | checked scroll late layout append; related CS-1..CS-9 findings only
tool: Bash | ok | ran the new jest file once, 2 red 2 green
verdict: red
findings: 1
p0: 0
artifact: src/chat/__tests__/scroll-late-layout.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```

QA-R1 | P1 | src/chat/MessageList.tsx | appended card scrolls (scrollToEnd or bubble top) on contentSizeChange before its own onLayout, so the card stays below the fold on web | src/chat/__tests__/scroll-late-layout.test.tsx
