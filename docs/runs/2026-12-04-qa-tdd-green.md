# qa-tdd green run, Storybook front door, 2026-12-04

Start commit 80b3914. Uncommitted engineer changes under test. Verdict: red (one deterministic jest failure).

QA-R1 | P1 | tests/device-catalog.test.ts DC-3 vs .storybook/main.ts | The engineer's new first glob `../src/**/*.mdx` makes the web catalog's first stories glob differ from `.rnstorybook/main.ts` (`src/**/*.stories.@(ts|tsx)`). DC-3 fails 3 of 3 runs (deterministic, not flaky). Decide: DC-3's regex only reads the first glob, so either DC-3 compares the stories entry that matches `.stories.` (a test change) or the order in main.ts changes; SB-6 may need to allow either. Not edited here, handed back. | tests/device-catalog.test.ts
QA-R2 | P2 | SB-9 spec correction | Spec said '/' focuses search; real shortcut is Ctrl/Cmd+K (engineer verified in a browser). I did not re-verify in a browser. Chase to review the spec correction. | tests/storybook-front-door.test.ts
QA-R3 | P2 | SB-11 | Build log has no file in CI; the build here exited 0 and the only "error" text in the log is the file name ErrorState.stories. Compile-error check is by exit code only. | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: run all suites 3x for the Storybook front door
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | checked storybook front door findings
tool: Bash | ok | qa-run3 on typecheck, lint, scripts, jest, front-door; build-storybook once
verdict: red
findings: 3
p0: 0
artifact: docs/runs/2026-12-04-qa-tdd-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
