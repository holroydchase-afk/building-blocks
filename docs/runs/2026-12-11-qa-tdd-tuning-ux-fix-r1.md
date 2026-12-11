# qa-tdd, Tuning UX fix round 1 (PR 158), red

Failing tests for UXR-R1..R7 in `src/tuning/__tests__/uxfix.test.tsx` (24 tests, 20 red; the 4 that pass already hold today: R2 no preview, R3 Light first render, R7 name and 44 pt, R6 no options). UXR-R8..R10 deferred.

Existing tests changed because the new contract replaces their wording: `parts.test.tsx` (3 lines: "Weight: 40%", "Gap: 3", "Weight: 100%" now the slider's own label and value rows) and `parts2.test.tsx` ("Copy Page" label to "Copy hex" x4; RoleMapper "Pass 21:1" x2 and "Too faint ..." lines to the pair wording x3; ResetExport "Copied" to "Copied CSS"; TuningPanel "Gap: 50px" and "Gap: 20px" to label and value rows).

Not covered: real phone, VoiceOver, text size, the sticky layout at 390 (AC-R2 is layout, not testable in jest; only the order is pinned), 1280 side by side.

QA-R1 | P2 | RoleMapper missing colour | when `against` is not a role the line still shows the id ("Pick ghost first", "Words on page: ...") | none (spec silent; needs a decision)
QA-R2 | P2 | docs/tuning/README.md line 53 | still documents the old "Pass 7.4:1" wording | none (engineer to update with the fix)

```agentrun
date: 2026-12-11
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for Tuning UX fix round 1 (UXR-R1..R7, PR 158)
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-memory | ok | searched tuning contrast copy, no prior finding covers this
tool: Bash | ok | jest src/tuning red: 20 new failures plus 86 existing tests that pin the new wording
verdict: red
findings: 2
p0: 0
artifact: src/tuning/__tests__/uxfix.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
