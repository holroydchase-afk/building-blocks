# qa-tdd 2026-12-04: failing test for chat scroll-follow (CS-10..CS-12)

Test file: src/chat/__tests__/scroll-follow.test.tsx (new; no source edited). Start commit 5be4ae4.
Red: CS-10 fails: after the list's own scrollTo(100) and a scroll event at y 100 (content 520, viewport 300, gap 120), the bubble growing to 700 and content to 820 makes no scrollTo call (expected [100], got []). The old onScroll rule flips atEnd false.
Passing guards: CS-11 (reader 100 px above the placed y is left alone), CS-12 (short list, scroll away at gap over 80, no scroll on append; same as CS-7).

QA-R1 | P1 | MessageList.onScroll | atEnd derived only from measured gap, so the list loses "following" after its own scrollTo when content then grows; newest card stays below the fold | src/chat/__tests__/scroll-follow.test.tsx
QA-R2 | P2 | spec | scrollToEnd path (short newest bubble) has the same gap risk after a growing card; not covered by CS-10..12, spec silent | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing test for scroll-follow after the list's own scroll (CS-10..CS-12)
tool: agent-guard | ok | kill switch not tripped
tool: agent-guard | ok | only-tests
tool: agent-memory | ok | not run (tools/ absent; no prior finding checked)
tool: Bash | ok | ran jest on the new file once (red)
verdict: red
findings: 2
p0: 0
artifact: src/chat/__tests__/scroll-follow.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```

Update (coordinator): CS-11 now fires scroll y=100 (landed) then y=0 (reader up 100 px) before growth. New CS-13: a mid-glide scroll event y=30 (between 0 and the placed 100) must not drop following; growth must scrollTo y=100. CS-10 and CS-13 are red on the old rule (gap read from the event); CS-11 and CS-12 pass. CS-10 asserts exactly one placement scrollTo(100) before growth.

Update 2 (coordinator): CS-14 (new user message re-pins: a clamp-induced away scroll 0 -> 184 right after it must not stop the reply scroll) and CS-15 (guard, same sequence without a user message: stays away, 0 calls), real timers. Result on the current tree is in the hand-back report.
