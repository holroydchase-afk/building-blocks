Red step for SPEC-FAKE-RUNNER.md (CL-126..CL-140): 78 failing tests written in src/app-kit/__tests__/fakeRunner.test.ts, red because ../fakeRunner does not exist ("Cannot find module '../fakeRunner'"), 3 of 3 runs.
Checked against a throwaway reference implementation (deleted, never committed): 71 of 78 pass, the 7 that stay red are the docs, header and entry checks, so the tests are satisfiable. tsc is clean against that stub; against the repo as it is, tsc reports only the missing module (TS2307) and two cascading implicit-any errors.

Boundaries covered: latencyMs unset, 0, 0.5, 50 (49 vs 50 ms), -1, -0.001, NaN, +-Infinity; empty options object; -0 and NaN values; empty Uint8Array and a subarray view; invalid Date; falsy thrown values (0, undefined, null); 0, 1, 3, 100,000 calls/items; 5 MB buffer; 10,000-deep chain.
Not covered: class instances, Error objects as values, typed arrays other than Uint8Array, bigint, Map keys that are objects, getters, sparse arrays, a real (non-fake) clock under load.

QA-R1 | P2 | SPEC-FAKE-RUNNER.md CL-140 | spec says fakes.md gains a section but never says docs/app-kit/fakeRunner.md exists; the brief asks for that page, so CL-140.2 and CL-140.10 require it and CL-140.9 requires the fakes.md section | src/app-kit/__tests__/fakeRunner.test.ts
QA-R2 | P2 | SPEC-FAKE-RUNNER.md CL-138 | spec is silent on what run does with class instances, Error values, bigint and typed arrays other than Uint8Array; the choice is left to the engineer and is untested | none
QA-R3 | P2 | SPEC-FAKE-RUNNER.md CL-137 | spec is silent on very deep (non-cyclic) nesting; CL-137.4 accepts a copy or a plain Error but never a stack overflow, so the product decision is open | src/app-kit/__tests__/fakeRunner.test.ts

```agentrun
date: 2026-11-30
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for the fake runner (CL-126..CL-140)
tool: agent-guard | ok | kill
tool: agent-memory | ok | fake runner copy, no past finding covered it
tool: Bash | ok | qa-run3 3x red, eslint clean, tsc checked
tool: agent-guard | ok | only-tests
verdict: red
findings: 3
p0: 0
artifact: src/app-kit/__tests__/fakeRunner.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
