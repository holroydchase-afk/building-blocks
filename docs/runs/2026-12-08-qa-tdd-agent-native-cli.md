# qa-tdd 2026-12-08: failing tests for AN-1..AN-15 and AN-17..AN-21 (agent-native CLI, M1.1), pre-build

Start commit 83bf220. Nothing built, nothing committed. One spec change first (Chase's rule "never give developers or agents steps they won't bother with"):
the MCP `add_component` tool runs init first when `building-blocks.json` is missing, says so, and keeps the same safety; CLI `add` is unchanged (CLI-11).
Edited in SPEC-AGENT-NATIVE-CLI.md: the add_component design line, AN-11, the AN-11 criterion line, the "cut: init as its own MCP tool" line and the decision line.

Files: tests/cli/registry.test.ts (AN-1..4, AN-17 CLI; 15 tests, 12 red, 3 guards green), tests/cli/mcp-protocol.test.ts (AN-5, 6, 12, 13; 15 red),
tests/cli/mcp-tools.test.ts (AN-4 MCP, 7, 8, 9, 10, 11, 17 MCP; 28, 27 red, 1 guard green), tests/cli/an-safety.test.ts (AN-14; 6 red),
tests/agent-native-docs.test.ts (AN-15; 18 red), tests/cli/manifest.test.ts (AN-18..AN-21, Chase's showcase plan step 3: manifestVersion 1, PACKAGE_NAME in cli/brand.mjs only, privacy passthrough, one drift test per consumer; 15 red), helper tests/cli/mcp-helpers.ts (piped JSON-RPC client over `node cli/bin.mjs mcp`).
Red reason: the `mcp` and `registry` commands are not in `--help`, cli/registry.mjs is missing, docs do not mention them. AN-9 also runs add_component under
`node --permission` (no child process, writes only inside the app).

Not tested: AN-16 (manual, real MCP client). Boundaries: zero/missing/empty/whitespace query, wrong-typed arguments, 100 requests, split chunks, EOF; no dates or numbers are summed.

```qa
verdict: red
red: AN-1..AN-15 and AN-17..AN-21 fail first because the feature is missing: `building-blocks --help` lists no `registry` or `mcp` command (the guard stops each test before any spawn), cli/registry.mjs and cli/brand.mjs do not exist, index.mjs still holds the @holroyd strings, gen-llms.mjs parses index.ts, and README, AGENT.md, llms.txt, GETTING-STARTED and HANDOFF do not mention the new commands. 4 regression guards pass today on purpose (CLI-11 add before init, add Buton, exact name wins, empty registry list and add).
suite: cli-registry | npx jest --ci tests/cli/registry.test.ts | 3/12
suite: cli-mcp-protocol | npx jest --ci tests/cli/mcp-protocol.test.ts | 0/15
suite: cli-mcp-tools | npx jest --ci tests/cli/mcp-tools.test.ts | 1/27
suite: cli-an-safety | npx jest --ci tests/cli/an-safety.test.ts | 0/6
suite: cli-manifest | npx jest --ci tests/cli/manifest.test.ts | 0/15
suite: agent-native-docs | npx jest --ci tests/agent-native-docs.test.ts | 0/18
suite: existing-guards | npx jest --ci tests/agent-docs.test.ts tests/cli/add.test.ts tests/cli/bin.test.ts tests/cli/safety.test.ts tests/cli/init.test.ts | 94/0
QA-R1 | P2 | cli/index.mjs command dispatch | any unknown first word falls through to create (it would generate an app named mcp or registry), so the new commands must be in the help and the mistyped-command list | tests/cli/registry.test.ts
QA-R2 | P2 | SPEC-AGENT-NATIVE-CLI.md | data format of list_components, search_components and get_component results is not fixed (structuredContent or JSON in text); tests accept either and read "0 components" from the text | none
QA-R3 | P2 | SPEC-AGENT-NATIVE-CLI.md AN-13 | "a forced handler throw" has no defined trigger, so AN-13 uses hostile payloads and an all-JSON stdout check, not a real throw | tests/cli/mcp-protocol.test.ts
QA-R4 | P2 | SPEC-AGENT-NATIVE-CLI.md | silent on JSON-RPC batch arrays, blank lines, CRLF, string or null ids, tools/call before initialize, and several names in one add_component call; not tested | none
QA-R5 | P2 | SPEC-AGENT-NATIVE-CLI.md AN-16 | manual check in a real MCP client is owed and was not run; AN-17 sits between AN-15 and AN-16 in the list | none
QA-R6 | P2 | SPEC-AGENT-NATIVE-CLI.md AN-18 | the coordinator gave no way to set a component's privacy value, so the spec names buildManifest() and checkManifest() (my invention, rename in tests/cli/manifest.test.ts if the engineer picks other names) and passthrough is tested on checkManifest only | tests/cli/manifest.test.ts
QA-R7 | P2 | llms.txt Components section | AN-20 assumes it lists exactly the manifest entries that have docs; if a docs page exists for a name that is not exported, the test will show real drift | tests/cli/manifest.test.ts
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
tool: Bash | ok | ran the six new jest files once, 93 red and 4 guards green; existing 5 suites 94 green
tool: agent-guard | failed | only-tests trips on the requested spec edit, the only non-test change
tool: Bash | ok | post-build: qa-run3 on jest, test:scripts, typecheck, lint, all green 3x
verdict: green
findings: 5
p0: 0
artifact: tests/cli/mcp-tools.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```

## Post-build green run (engineer commit 9495760)

TEST CHANGE FOR REVIEW (ENG-R1): tests/cli/review-fixes.test.ts, UX-R3. The two tests rejected every ALL-CAPS name from the component group, but the real component FAB (src/native/components/FAB.tsx) is ALL-CAPS and AN-1/AN-21 need it listed. UX-R3 now allows an ALL-CAPS name only when `src/native/components/<Name>.tsx` exists, so BASE_TARGET, MIN_TARGET and useWebFocusRing stay out of the component group (the separation intent is kept; the explicit exclusion and `add` refusal tests are unchanged). No src or cli code changed. AN-22: none (name-free, not cheap).

```qa
verdict: green
suite: jest | npx jest --ci | 12175/0 12175/0 12175/0
suite: scripts | npm run test:scripts | 289/0 289/0 289/0
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
```

## Post-fix green run 2 (engineer commit 68bc845, test conflicts resolved)

TESTS CHANGED FOR REVIEW (tests only, no src or cli code touched):
- ENG-R1: tests/agent-native-docs.test.ts, AN-15. For README.md the "MCP config snippet" test now expects a link to AGENT.md and no copied snippet (UXR-R3: one sentence plus link). AGENT.md and llms.txt still must carry the exact snippet.
- ENG-R2: tests/cli/manifest.test.ts, AN-18. The exact key list now includes `summary` (UXR-R7).
- ENG-R3: tests/cli/mcp-tools.test.ts, AN-7 Badge. Calls get_component with files:['native/kit.tsx'] (UXR-R4 makes source opt-in); the text-equals-real-file loop now checks only files that carry text, and every listed file must still have a path.
- ENG-R4: tests/cli/review-round1.test.ts, UXR-R4 files test. Uses native/kit.tsx (Chip lives there).
Boundaries: no numeric or date inputs in this change. QA-R: none new.

```qa
verdict: green
suite: jest | npx jest --ci | 12205/0 12205/0 12205/0
suite: test:scripts | npm run test:scripts | 289/0 289/0 289/0
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
suite: gen-llms | node scripts/gen-llms.mjs --check | 1/0 1/0 1/0
```
