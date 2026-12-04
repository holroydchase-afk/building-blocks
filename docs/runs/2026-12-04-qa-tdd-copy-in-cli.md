# qa-tdd run, 2026-12-04: failing tests for SPEC-COPY-IN-CLI (CLI-1..CLI-17, CLI-19)

Findings
QA-R1 | P2 | docs/product/SPEC-COPY-IN-CLI.md | spec leaves open how a "temp copy of src" reaches the CLI, the output format of list, and whether list needs init; tests assume cli/bin.mjs reads ../src relative to itself and list prints one name per line plus "<n> components" | tests/cli/helpers.ts
QA-R2 | P2 | docs/product/SPEC-COPY-IN-CLI.md | CLI-6 cannot be proven on the real source: no exported component reaches a file with a platform twin today, so the test plants twins in a temp package | tests/cli/add.test.ts
QA-R3 | P2 | docs/product/SPEC-COPY-IN-CLI.md | spec silent on whether add is atomic when one of several names is unknown or a self-import is found; tests assume nothing is written | tests/cli/add.test.ts

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for the copy-in CLI (CLI-1..CLI-17, CLI-19)
tool: agent-memory | failed | not run: the sandbox denied scripts/agent-memory.mjs
tool: agent-guard | ok | kill qa-tdd (exit 0, run after the first attempt was denied by the sandbox)
tool: agent-guard | failed | only-tests: only untracked docs/product/SPEC-COPY-IN-CLI.md (the spec, not mine) is not a test file
tool: Bash | ok | npm ci, then jest on tests/cli, packaging, agent-docs: 83 failed, 27 passed, all new CLI tests red
verdict: red
findings: 3
p0: 0
artifact: tests/cli
escalated: yes
escalation_reason: harness showed no token or cost count
```
