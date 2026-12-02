# qa-tdd: EV-1..EV-7 red tests (Easy view layer)

Start commit 7729a2636e422056aee5020eb9a40c675e4866f7. Only file written: src/native/__tests__/easyViewLayer.test.tsx.
Red: 12 failed, 3 passed (the 3 are regression guards: theme.easyView false by default, accent/neutral badges have no ring, danger fill unchanged).
Rest of suite (jest, easyViewLayer excluded): 178 suites / 8515 tests pass, 1 fails (tests/contract.test.ts CL-10), caused by the untracked docs/design/STANDARDS.md line 14, not by this work (passes with untracked files stashed).

QA-R1 | P2 | docs/design/STANDARDS.md:14 | contains the word "circle" ("24 px circle"), which trips the CL-10 no-product-words scan in tests/contract.test.ts; the file is untracked and will fail CI when committed | tests/contract.test.ts
QA-R2 | P2 | only-tests guard | agent-guard only-tests --base trips on pre-existing untracked docs (SPEC-EASY-VIEW-LAYER.md, STANDARDS.md, docs/cycles/building-blocks-2); none written by qa-tdd | none

tool: agent-memory | ok | searched easy view preset, only prior Easy view test findings, none cover the preset
tool: agent-guard | ok | kill qa-tdd, exit 0
tool: agent-guard | failed | only-tests tripped on pre-existing untracked non-test docs, not my changes

```agentrun
date: 2026-12-02
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests EV-1..EV-7 for SPEC-EASY-VIEW-LAYER
tool: Bash | ok | ran jest on easyViewLayer and the full suite
verdict: red
findings: 2
p0: 0
artifact: src/native/__tests__/easyViewLayer.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
