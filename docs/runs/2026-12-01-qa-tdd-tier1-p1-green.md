# qa-tdd run, 2026-12-01: P1 (Switch, Divider, Link, Spinner), green 3x

First attempt was flaky: one jest run of three showed 1 failed (4466/1) while the other two passed, under heavy machine load
(46 s runs against 21 s). The failing test could not be named (output was cut by the harness) and 7 later full runs, 3 through
qa-run3 and 4 plain, all passed 4467/0. Filed as QA-R1 rather than retried away.

QA-R1 | P2 | full jest suite (not the P1 files) | one run in three failed 1 test under load; unreproducible in 7 reruns, test not identified | none

Re-run after the ux-reviewer fixes (UX-R1, UX-R2, 41 more tests): jest 4508/0 x3, typecheck and lint clean.

Also fixed during the build (test bugs of mine, not product bugs): getByTestId skips hidden elements (Divider tests now pass includeHiddenElements); Pressable folds aria-checked into the host's state, so the Switch test looks for the prop on the element that was given it.

```qa
verdict: green
suite: jest | npx jest --ci | 4508/0 4508/0 4508/0
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
QA-R1 | P2 | full jest suite | one run in three failed 1 test under load once; not reproducible in 7 reruns, test not identified | none
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green 3x run for P1 Switch, Divider, Link, Spinner
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 4467/0 x3, typecheck 3x, lint 3x
verdict: green
findings: 1
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-tier1-p1-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
