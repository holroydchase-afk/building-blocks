Spec for SPEC-FAKE-RUNNER.md: handed back in the reply (spec block below).

lint-ok: SL-7 no README or landing claim changes; only docs/app-kit/fakes.md gains a section, checked by CL-140

```spec
verdict: ready
bet: Hearth's fake API and any new product reuse one tested wait-delay-copy wrapper; it worked when Hearth's FakeApi.run is replaced with no test change
step: M1.1 | Failing tests for CL-126..CL-140 | red for the right reason | 0.5 session
step: M1.2 | Build createFakeRunner and docs | CL-126..CL-140 green 3x | 1 session
step: M1.3 | Hearth adoption PR | contract, FakeBackend and e2e web smoke green 3x unchanged | 1 session
criterion: CL-126 | auto | Given a whenReady gate that is closed, then f has 0 calls before the gate opens and 1 call after
criterion: CL-127 | auto | Given latencyMs 50 on a fake clock, then run resolves at 50 ms and not at 49 ms; with 0 then 0 timers are pending
criterion: CL-131 | auto | Given a hook that throws the string "boom", then run rejects with "boom" (same value)
criterion: CL-134 | auto | Given a returned object copy mutated to a: 2, then the next run returns a: 1
criterion: CL-135 | auto | Given a Uint8Array, a Date and a key set to undefined, then the copy keeps all three types and the key
criterion: CL-136 | auto | Given JSON.parse of a __proto__ key, then the copy has 1 own "__proto__" key and Object.prototype.x is undefined
criterion: CL-137 | auto | Given a cyclic input, then run rejects with a plain Error saying "cyclic" and does not hang
criterion: CL-138 | auto | Given a 5 MB Uint8Array and 100000 objects, then the copy succeeds and shares no buffer
criterion: CL-139 | auto | Given runRaw, then the resolved value is 1 identical object (toBe) to what f returned
criterion: CL-140 | auto | Given the product-words grep over src and docs/app-kit, then it finds 0 matches
cut: Retry and failure-injection helpers | not in Hearth's source; fail stays on the rate limiter
cut: Fake timers inside the library | tests own the clock
risk: Copy differs from Hearth's JSON copy (Date, undefined, Uint8Array now kept) | CL-135
risk: Cyclic or huge input hangs a demo | CL-137
handoff: qa-tdd | failing tests for CL-126..CL-140 | red for the right reason
handoff: engineer | build fakeRunner.ts, export it, add the fakes.md section | CL-126..CL-140 green 3x
handoff: qa-tdd | Hearth adoption PR suites 3x | existing tests unchanged and green
```

```agentrun
date: 2026-11-30
agent: staff-pm
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: scope createFakeRunner (SPEC-FAKE-RUNNER.md)
tool: agent-guard | ok | kill
tool: agent-memory | ok | fake runner, checked
tool: Bash | ok | check-spec and spec-lint exit 0
verdict: ready
findings: 0
p0: 0
escalated: yes
escalation_reason: harness showed no token or cost count
```
