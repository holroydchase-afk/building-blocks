Pre-build run: failing tests for parseStored (STORE-1..5) and withTimeout (TIME-1..5). Red result: 2 suites failed, 38/38 tests failed, all with "Cannot find module '../parseStored'" / '../withTimeout' (modules not yet written). tsc and eslint clean.

Boundaries covered: parseStored null/undefined/empty/whitespace, truncated and invalid JSON, falsy valid values (0, false, ""), JSON null, throwing guard and throwing safeParse, __proto__ and constructor.prototype keys, 1 MB string, unicode and NUL, 100k-deep nesting. withTimeout NaN, Infinity, -Infinity, -1 (RangeError as rejection, no timer started), 0 (valid), late resolve and late rejection after timeout (no unhandled rejection), default timer leaves getTimerCount() at 0 on win, lose and reject.
Not covered: negative zero, ms above the 32-bit setTimeout limit (spec silent), non-promise `work`, AbortSignal.

QA-R1 | P2 | withTimeout ms > 2^31-1 | setTimeout overflows and fires at once on the default timer; spec is silent | none
QA-R2 | P2 | withTimeout non-promise work | spec types it as Promise only; thenables untested | none

```agentrun
date: 2026-11-28
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for parseStored (STORE-1..5) and withTimeout (TIME-1..5)
tool: agent-memory | ok | checked timeout parseStored, no matches
tool: agent-guard | ok | kill
tool: agent-guard | ok | only-tests
tool: Bash | ok | npx jest on both suites, red 38/38; tsc and eslint clean
verdict: red
findings: 2
p0: 0
artifact: src/app-kit/__tests__/parseStored.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
