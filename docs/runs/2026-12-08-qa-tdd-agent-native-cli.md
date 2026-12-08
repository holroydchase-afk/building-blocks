# qa-tdd 2026-12-08: failing tests for AN-1..AN-15 and AN-17 (agent-native CLI, M1.1), pre-build

Start commit 83bf220. Nothing built, nothing committed. One spec change first (Chase's rule "never give developers or agents steps they won't bother with"):
the MCP `add_component` tool runs init first when `building-blocks.json` is missing, says so, and keeps the same safety; CLI `add` is unchanged (CLI-11).
Edited in SPEC-AGENT-NATIVE-CLI.md: the add_component design line, AN-11, the AN-11 criterion line, the "cut: init as its own MCP tool" line and the decision line.

Files: tests/cli/registry.test.ts (AN-1..4, AN-17 CLI; 15 tests, 12 red, 3 guards green), tests/cli/mcp-protocol.test.ts (AN-5, 6, 12, 13; 15 red),
tests/cli/mcp-tools.test.ts (AN-4 MCP, 7, 8, 9, 10, 11, 17 MCP; 28, 27 red, 1 guard green), tests/cli/an-safety.test.ts (AN-14; 6 red),
tests/agent-native-docs.test.ts (AN-15; 18 red), helper tests/cli/mcp-helpers.ts (piped JSON-RPC client over `node cli/bin.mjs mcp`).
Red reason: the `mcp` and `registry` commands are not in `--help`, cli/registry.mjs is missing, docs do not mention them. AN-9 also runs add_component under
`node --permission` (no child process, writes only inside the app).

Not tested: AN-16 (manual, real MCP client). Boundaries: zero/missing/empty/whitespace query, wrong-typed arguments, 100 requests, split chunks, EOF; no dates or numbers are summed.

```qa
verdict: red
suite: cli-registry | npx jest --ci tests/cli/registry.test.ts | 3/12
suite: cli-mcp-protocol | npx jest --ci tests/cli/mcp-protocol.test.ts | 0/15
suite: cli-mcp-tools | npx jest --ci tests/cli/mcp-tools.test.ts | 1/27
suite: cli-an-safety | npx jest --ci tests/cli/an-safety.test.ts | 0/6
suite: agent-native-docs | npx jest --ci tests/agent-native-docs.test.ts | 0/18
QA-R1 | P2 | cli/index.mjs command dispatch | unknown first word falls through to create | tests/cli/registry.test.ts
QA-R2 | P2 | SPEC-AGENT-NATIVE-CLI.md | tool result data format unspecified | none
QA-R3 | P2 | SPEC-AGENT-NATIVE-CLI.md AN-13 | forced handler throw has no defined trigger | tests/cli/mcp-protocol.test.ts
QA-R4 | P2 | SPEC-AGENT-NATIVE-CLI.md | batch arrays, blank lines, CRLF, string ids, call before initialize, several names unspecified | none
QA-R5 | P2 | SPEC-AGENT-NATIVE-CLI.md AN-16 | manual real-client check owed | none
```

```agentrun
date: 2026-12-08
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for AN-1..AN-15 and AN-17 (agent-native CLI and MCP server), plus the add_component-inits-first spec change
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | mcp registry cli, no covering finding
tool: Bash | ok | ran the five new jest files once, 78 red and 4 guards green; existing 5 suites 94 green
tool: agent-guard | failed | only-tests trips on the requested spec edit, the only non-test change
verdict: red
findings: 5
p0: 0
artifact: tests/cli/mcp-tools.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
