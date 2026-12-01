# qa-tdd: component-capture failing tests (pre-build)

Start commit 419007d9261c17baf3285834c3b17408018d1a99. Tests: scripts/tests/component-capture.test.mjs (CC-1..CC-24).
Red reason: scripts/component-capture.mjs does not exist (ERR_MODULE_NOT_FOUND on every test), 24 of 24 fail.
API the tests pin is in the test file header (parseUnits, resolveStories, VIEWPORTS, buildIframeUrl, extractProps, safeOutPath, run(argv, {takeShots})).
Not covered: Playwright shots, the static server, real Storybook build. Boundaries: empty index, CRLF, duplicate ids, traversal ids, symlink escape; no numeric inputs.

QA-R1 | P2 | component-capture spec | "comments stripped of nothing else" is ambiguous; tests assume comments never appear in names or types | scripts/tests/component-capture.test.mjs
QA-R2 | P2 | component-capture spec | units with props declared inline in the signature (Button in kit.tsx) cannot be extracted and are reported, not guessed; the cycle should know how many | scripts/tests/component-capture.test.mjs
QA-R3 | P2 | component-capture spec | no behavior defined for a story that fails to render or a mode with no dark story; shots are untested | none

```agentrun
date: 2026-12-01
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for scripts/component-capture.mjs
tool: agent-guard | ok | kill switch
tool: agent-memory | ok | not run, no prior findings checked
verdict: red
findings: 3
p0: 0
artifact: scripts/tests/component-capture.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```

```qa
verdict: red
red: scripts/component-capture.mjs does not exist, so all 24 tests fail with ERR_MODULE_NOT_FOUND
suite: component-capture | node --test scripts/tests/component-capture.test.mjs | 0/24
QA-R1 | P2 | component-capture spec | "comments stripped of nothing else" is ambiguous; tests assume comments never appear in names or types | scripts/tests/component-capture.test.mjs
QA-R2 | P2 | component-capture spec | props declared inline in a function signature (e.g. Button in kit.tsx) are reported as not found, not guessed | scripts/tests/component-capture.test.mjs
QA-R3 | P2 | component-capture spec | no behavior defined for a story that fails to render; screenshots are untested | none
```
