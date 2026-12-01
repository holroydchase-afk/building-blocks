# qa-tdd run, 2026-12-01: P8 Popover and the Menu separator swap, green 3x

Tests: popover.test.tsx (CG-19.1..19.4, positionLayer `prefer`), menuSeparator.test.tsx (QA-R4 of the Select/Menu PR). Red first for the right reason (Popover not exported, `prefer` unknown, Menu never called Divider), then green. The full suite is 5927 tests in 150 suites; runs used `--runInBand` because the load average was about 5.

```qa
verdict: green
suite: jest | npx jest --ci --runInBand | 5927/0 5927/0 5927/0
suite: typecheck | npx tsc --noEmit | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
QA-R1 | P2 | Popover focus on the web | focus entering the panel and returning to the trigger is proven with a spy on focusNode, not in a real browser | none
QA-R2 | P2 | Menu separator wrapper | the Divider sits in a margin wrapper View (marginVertical), so the testID and hidden props are on the Divider inside it, not the wrapper; fine for screen readers, noted for snapshot users | none
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P8 Popover (CG-19) and the Menu separator swap to Divider (QA-R4)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | jest 5927/0 x3 (runInBand); typecheck and lint 3x clean
verdict: green
findings: 2
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p8-popover-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
