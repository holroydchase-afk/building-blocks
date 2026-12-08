# qa-tdd run, 2026-12-01: P3 Select, Menu and the anchor internals, green 3x

Tests: anchor.test.ts, select.test.tsx, menu.test.tsx, selectMenuReview.test.tsx (CG-1.1..1.6, CG-11.1..11.5, BUG-1, UX-R1..R3). Red first for the right reason (modules missing), then green. Suite went from 3973 (foundation) to 4342 tests.

QA-R1 | P2 | src/native/__tests__/modes.tsx | expectLabelled and expectTargets count BottomSheet's own scrim (a Pressable with onClick) as an unlabelled pressable, so any open-state check of a sheet-based component fails; worked around by checking rows and Close one by one | none
QA-R2 | P2 | full jest run under load | the first final 3x run was flaky (4342/0, 4341/1, 4342/0) while the machine load average was about 9 (other lanes running); the failing test was not captured (qa-run3 prints counts only); not reproduced in 9 later runs, 6 single and 3 recorded, all green | none
QA-R3 | P2 | commit tags | the BUG-1 red commit is tagged "[qa:post] [qa:red BUG-1]", so qa-cycle verify cannot see it, and the UX-R3 red test uses eachTheme (no it() line), so verify reports "adds no test"; history was not rewritten (hard rule), so verify fails on these two ids | none
QA-R4 | P2 | Menu separator | draws a local hairline, not Divider, because Divider (P1) is not merged on this branch; swap it after P1 merges | none

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green 3x run for the P3 Select, Menu and anchor internals PR, with post-build tests (BUG-1) and the ux-reviewer fixes (UX-R1..R3)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 4342/0 x3; typecheck and lint 3x clean
verdict: green
findings: 4
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p3-select-menu-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
