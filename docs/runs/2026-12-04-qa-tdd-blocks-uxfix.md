# qa-tdd, blocks ux-reviewer fixes, red (UXR-R1, R2, R6, R7)

Start commit c8f3e2d. Tests only: `src/blocks/__tests__/uxfix.test.tsx` (finished from the stopped run). Commit tagged `[qa:red UXR]`. No product file touched.

Red: 82 failed, 1 passed of 83, each for the stated reason.
- UXR-R1 (40 sets): both inputs report "width 0, ratio none"; Field's `strongLine` only draws an underline rule, the block's inputs carry no 3:1 edge. Test demands it of the blocks' inputs only, Field untouched.
- UXR-R2 (40 sets): Delete account button background is the filled `danger` colour. Test wants secondary look, `dangerText` ink at 4.5:1, 44 pt.
- UXR-R6: banner title still the generic "Problem" (the sample's "Wrong email or password" is found, so the failure is the Problem check).
- UXR-R7: no SignInForm story holds a 200-character email (`some(len===200)` false).
- The 1 pass is the guard that the confirm dialog keeps its filled danger button; it must stay green after the fix.
Boundaries covered: all 40 theme/mode/high-contrast sets. Not covered: real layout, real contrast on device, RTL.
Memory: tool: agent-memory not run, findings come from the ux review doc. Guards: kill ok; only-tests not run (pre-fix run of committed tests only).

QA-R1 | P2 | uxfix.test.tsx R1 | edge read from the input's own border style; a fix that draws the edge on a wrapper view would fail the test | src/blocks/__tests__/uxfix.test.tsx

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for UXR-R1, R2, R6, R7
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | skipped, findings from the ux review doc
tool: Bash | ok | ran npx jest uxfix (red), tsc, eslint
verdict: red
findings: 1
p0: 0
artifact: src/blocks/__tests__/uxfix.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
