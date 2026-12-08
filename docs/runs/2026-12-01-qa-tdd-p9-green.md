# qa-tdd run, 2026-12-01: component gaps P9 (PasswordField, KeyboardAvoidingForm, Banner, Stepper), green 3x

Red first: 342 new tests failed because none of the four components existed ([qa:pre] commit). One test-side fix before any build: the KeyboardAvoidingForm footer is found by testID (`form-footer`) because the avoiding view's own wrapper hid the footer's wrapper from a parent walk. Green after the build: 342 pass (CG-21.1 to 21.3, CG-22.1 to 22.3, CG-28.1 to 28.4, CG-23.1 to 23.3, with the theme-sweep tests over all 40 sets); the full suite is 6353 tests, 3 runs (--runInBand, the machine is shared). The only post-build test change was one lint warning (an inline style in a test).

Not testable in jest: the real keyboard moving the footer on a device (CG-22.2 is proved by structure, a flexing scroll area and a simulated keyboardDidShow, not by layout on a phone), and the PasswordField toggle's placement at the end of the box (measured at runtime with onLayout; jest never lays out).

QA-R1 | P2 | keyboardAvoidingForm.test.tsx | the footer-offset test walked parents and stopped at KeyboardAvoidingView's own inner View, so it could never have passed; fixed in the test before the build (testID), no assertion weakened | src/native/__tests__/keyboardAvoidingForm.test.tsx

```qa
verdict: green
suite: jest | npx jest --ci --runInBand | 6353/0 6353/0 6353/0
suite: typecheck | npx tsc --noEmit | 1/0 1/0 1/0
suite: lint | npx eslint . | 1/0 1/0 1/0
QA-R1 | P2 | keyboardAvoidingForm.test.tsx | the footer-offset test walked parents and stopped at KeyboardAvoidingView's own inner View, so it could never have passed; fixed in the test before the build (testID), no assertion weakened | src/native/__tests__/keyboardAvoidingForm.test.tsx
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P9 PasswordField, KeyboardAvoidingForm, Banner, Stepper (CG-21, CG-22, CG-28, CG-23)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 6353/0 x3; typecheck and lint 3x clean
verdict: green
findings: 1
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p9-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
