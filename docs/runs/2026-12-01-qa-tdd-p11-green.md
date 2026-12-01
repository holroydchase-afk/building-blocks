# qa-tdd run, 2026-12-01: component gaps P11 (OTP input, Swipeable row), green 3x

Red first: 201 new tests failed because neither component existed (commit [qa:pre]). Green after the build: 204 tests pass incl. UX-R1 (OtpInput CG-20.1 to 20.4 and SwipeableRow CG-26.1 to 26.3, each across 40 theme sets); the full suite is 6215 tests, 3 runs (--runInBand, the machine is shared). Two test mistakes fixed while building (no assertion weakened): the digit boxes are hidden from screen readers on purpose, so tests query them with includeHiddenElements; and the custom actions live on a `-content` element so the More button stays its own element. ux-reviewer found one P1 (UX-R1, a web-invalid `direction` style on the OtpInput boxes): three tests added red first (commit [qa:red UX-R1], 2 failed for the right reason), then fixed, so the final run is 6215 tests, 3 runs green. Findings are in docs/reviews/2026-12-01-ux-reviewer-p11.md.

QA-R1 | P2 | otpInput.test.tsx, swipeableRow.test.tsx | the two test mistakes above, found while building, not component bugs | src/native/__tests__/otpInput.test.tsx

```qa
verdict: green
suite: jest | npx jest --ci --runInBand | 6215/0 6215/0 6215/0
suite: typecheck | npx tsc --noEmit | 1/0 1/0 1/0
suite: lint | npx eslint . | 1/0 1/0 1/0
QA-R1 | P2 | otpInput.test.tsx, swipeableRow.test.tsx | the two test mistakes above, found while building, not component bugs | src/native/__tests__/otpInput.test.tsx
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P11 OTP input and Swipeable row (CG-20, CG-26)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 6215/0 x3; typecheck and lint 3x clean
verdict: green
findings: 1
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p11-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
