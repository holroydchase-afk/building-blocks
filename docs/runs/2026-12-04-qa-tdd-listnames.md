# qa-tdd run, 2026-12-04: listNames fix for the new `list` format, full gates 3x

Findings
QA-R4 | P2 | tests/cli/helpers.ts | test bug: listNames counted the new list group headers as component names (4 tests failed: CLI-5 x2, CLI-7, CLI-13); fixed to read only the indented lines of the Components section, no assertion changed | tests/cli/add.test.ts
QA-R5 | P2 | docs/product/SPEC-COPY-IN-CLI.md | CLI-18 stays a manual item (owed, not run here) | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: fix listNames for the new list format, run typecheck, lint, test:scripts and full jest 3x
tool: agent-memory | failed | not run: not needed for a one-line helper fix
tool: agent-guard | ok | kill qa-tdd (exit 0)
tool: Bash | ok | typecheck and lint clean; test:scripts 86/86; jest --ci 10292 passed x3 via qa-run3
verdict: green
findings: 2
p0: 0
artifact: tests/cli/helpers.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
