Findings (QA-R numbering for this run):
QA-R1 | P2 | src/app-kit/randomCode.ts normalizeCode | toUpperCase lets non-ASCII letters through as code letters (long s becomes S, sharp s becomes SS), so typed look-alikes are accepted | src/app-kit/__tests__/normalizeCodeHostile.test.ts (red, commit ec7db05, BUG-58)

Hostile cases read and found covered or safe: rateLimit (__proto__ key, frozen map, fractional max, damaged entries), fakeStore (throwing listener, damaged lastTs, failing ready), randomCode (empty or short byte source capped at 1000 draws, repeat or oversize alphabet), apiError (proxy that throws, foreign copy, bad retryCodes). Not covered: clock moving backwards in rateLimit (future times stay counted until the clock catches up), P2 at most.

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green 3x for CL-42..CL-57 (typecheck, lint, jest, storybook), check-private, hostile review of apiError, fakeStore, randomCode, rateLimit
tool: agent-guard | ok | kill switch not set
tool: agent-memory | ok | checked rateLimit randomCode fakeStore, no match
tool: Bash | ok | qa-run3 typecheck, lint, jest (1076 tests), storybook each 3x green on 05c6bb3
tool: Bash | ok | check-private clean
verdict: red
findings: 1
p0: 0
artifact: src/app-kit/__tests__/normalizeCodeHostile.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
