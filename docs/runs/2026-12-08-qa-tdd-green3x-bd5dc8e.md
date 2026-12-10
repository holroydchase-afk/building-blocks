# qa-tdd green-3x run (2026-12-08, bd5dc8e, round-2 fixes)

typecheck and strict lint pass. `npm test` 3 runs: jest 264 suites, 12280 passed, 1 todo, identical each run; node --test 288 pass, 1 fail, identical each run. The one failure is SITE-2 (built Storybook index has 1 Easy View entry: native-sensitivefield--easy-view). Not flaky: same failure 3 of 3.

SITE-2 is NOT pre-existing. In a worktree of origin/main (6712042) the file passes (3/3 tests). CI runs it: ci.yml runs `npm test`, which runs test:scripts (`node --test scripts/tests/*.test.mjs`), and the test builds Storybook itself. The cause is the new export `EasyView` in src/native/stories/SensitiveField.stories.tsx line 27 (story name "Easy View"). Fix is a rename of that story (engineer, product code); the test was not edited. Branch is also behind origin/main (83bf220 -> 6712042).

QA-R13 | P1 | src/native/stories/SensitiveField.stories.tsx:27 | story named EasyView makes SITE-2 fail (CI red); engineer's "pre-existing" claim is wrong | scripts/tests/site-reusables-index.test.mjs

Guard note: `node scripts/agent-guard.mjs kill qa-tdd` was denied by the permission classifier, so it did not run; I checked by hand that .claude/agents.off and .claude/qa-tdd.off do not exist.

```agentrun
date: 2026-12-08
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: typecheck, lint, npm test 3x on bd5dc8e; verify SITE-2 against origin/main and CI
tool: agent-memory | failed | call denied by permission classifier, not run
tool: agent-guard | failed | kill qa-tdd denied by permission classifier; kill files checked by hand, absent
verdict: red
findings: 1
p0: 0
artifact: docs/runs/2026-12-08-qa-tdd-green3x-bd5dc8e.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
