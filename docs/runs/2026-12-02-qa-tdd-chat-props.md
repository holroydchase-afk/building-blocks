# qa-tdd run: chat primary choice, disabled composer, header slot

QA-R1 | P2 | SPEC-CHAT-LAYER CX | spec silent on `primary` combined with `variant: 'quiet'` | none
QA-R2 | P2 | SPEC-CHAT-LAYER CX | spec silent on composerPlaceholder while composerDisabled with no composerDisabledText (brief says default) | none
QA-R3 | P2 | SPEC-CHAT-LAYER CX | spec silent on headerSlot when no title is given | none
QA-R4 | P2 | ChatScreen composer | disabled composer with an in-flight reply: Stop must stay usable (guard CX-23, passes today) | src/chat/__tests__/choiceprops.test.tsx

```agentrun
date: 2026-12-02
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests CX-1..CX-29 for ChoiceButtons primary, ChatScreen composerDisabled and headerSlot
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | checked chat composer choice, no covering finding
tool: agent-guard | failed | only-tests flags the spec doc (requested) and the node_modules symlink (uncommitted)
verdict: red
findings: 4
p0: 0
artifact: src/chat/__tests__/choiceprops.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
