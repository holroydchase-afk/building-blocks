# qa-tdd run: StepList card (pre-build, red)

QA-R1 | P2 | docs/product/SPEC-CHAT-LAYER.md | the request set no caps for note and footer, and no status words or testIDs; qa-tdd fixed them in the spec section (note 120, footer 200, Waiting/Working/Done/Stopped/Unreadable) for Chase or the engineer to confirm | src/chat/__tests__/steplist.test.tsx
QA-R2 | P2 | steplist.test.tsx SL-9 | 28 invalid-payload cases and the guard tests pass today because an unregistered kind already falls back to text; they only bite once the kind exists | src/chat/__tests__/steplist.test.tsx

```agentrun
date: 2026-12-02
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests SL-1..SL-11 for the StepList chat kind
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | checked past chat/builtin findings (InfoCard edge, polish)
tool: agent-guard | failed | only-tests tripped on the spec doc, which the task asked for
verdict: red
findings: 2
p0: 0
artifact: src/chat/__tests__/steplist.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
